package com.pub_game_be.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

import java.io.InputStream;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Banca degli indizi Celebrità: quattro indizi per persona, due ampi e due
 * specifici, ognuno con la fonte, e nessuno che sveli il nome.
 *
 * <p>Il file è versionato (al contrario di `media-it.json`), quindi questo test
 * gira sempre, anche in CI. La revisione umana dei contenuti resta a campione su
 * `docs/DOMANDE-DA-REVISIONARE.md`: qui si controlla la forma e la provenienza,
 * non la verità storica di ogni frase.</p>
 */
class CelebrityClueBankTest {

    private static final List<String> LIVELLI = List.of("ampio", "ampio", "specifico", "specifico");
    private static final Set<String> SOTTO_AMBITI = Set.of(
            "storia", "arte", "scienza", "letteratura", "musica", "sport", "cinema", "tv", "spettacolo");

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void ogniPersonaHaQuattroIndiziOrdinatiConFonte() throws Exception {
        JsonNode root = bank();
        JsonNode persone = root.path("persone");
        assertThat(persone.isArray()).as("elenco delle persone").isTrue();
        // Requisito della serata con i più piccoli: almeno 120 celebrità fra
        // Musica e Sport/Cinema/TV/Spettacolo e almeno 30 fra Storia, Arte,
        // Scienza e Letteratura, tutte con quattro indizi.
        assertThat(persone.size()).as("persone con indizi").isGreaterThanOrEqualTo(150);
        int moderni = 0;
        int culturali = 0;
        for (JsonNode persona : persone) {
            if (persona.path("ambito").asInt(0) == 1) culturali += 1;
            else moderni += 1;
        }
        assertThat(moderni).as("celebrità Musica, Sport, Cinema, TV, Spettacolo").isGreaterThanOrEqualTo(120);
        assertThat(culturali).as("personaggi di Storia, Arte, Scienza, Letteratura").isGreaterThanOrEqualTo(30);

        Set<String> testi = new HashSet<>();
        List<String> problems = new ArrayList<>();

        for (JsonNode persona : persone) {
            String nome = persona.path("nome").asText("").trim();
            assertThat(nome).as("nome della persona").isNotBlank();

            int ambito = persona.path("ambito").asInt(0);
            if (ambito < 1 || ambito > 4) {
                problems.add(nome + ": ambito " + ambito);
            }
            if (!SOTTO_AMBITI.contains(persona.path("sottoAmbito").asText(""))) {
                problems.add(nome + ": sotto-ambito " + persona.path("sottoAmbito").asText(""));
            }
            if (!persona.path("pagina").asText("").startsWith("https://it.wikipedia.org/")) {
                problems.add(nome + ": pagina Wikipedia assente");
            }

            JsonNode indizi = persona.path("indizi");
            if (!indizi.isArray() || indizi.size() != 4) {
                problems.add(nome + ": indizi " + indizi.size() + " invece di 4");
                continue;
            }

            for (int index = 0; index < indizi.size(); index++) {
                JsonNode indizio = indizi.get(index);
                String testo = indizio.path("testo").asText("").trim();
                String livello = indizio.path("livello").asText("");
                String fonte = indizio.path("fonte").asText("");

                if (!LIVELLI.get(index).equals(livello)) {
                    problems.add(nome + ": indizio " + (index + 1) + " è " + livello
                            + ", atteso " + LIVELLI.get(index));
                }
                if (testo.length() < 12 || testo.length() > 220) {
                    problems.add(nome + ": indizio " + (index + 1) + " lungo " + testo.length());
                }
                if (!fonte.startsWith("https://")) {
                    problems.add(nome + ": indizio " + (index + 1) + " senza fonte");
                }
                if (mentionsName(testo, nome)) {
                    problems.add(nome + ": indizio " + (index + 1) + " svela il nome");
                }
                if (!indizio.path("verificato").asBoolean(false)) {
                    problems.add(nome + ": indizio " + (index + 1) + " non verificato");
                }
                String key = fold(testo);
                if (!testi.add(key)) {
                    problems.add(nome + ": indizio ripetuto in un'altra persona");
                }
            }

            // N-22: i primi due indizi non possono raccontare lo stesso fatto,
            // né fra loro né rispetto alla carriera. L'epoca costruita come
            // «Secolo: professione» ripete il primo indizio; quella incollata
            // alla carriera ripete il terzo. Il controllo guarda il testo, non
            // l'uguaglianza, e riconosce anche le copie parziali (vedi
            // ripeteLoStessoFatto).
            String professione = indizi.get(0).path("testo").asText("").trim();
            String epoca = indizi.get(1).path("testo").asText("").trim();
            if (ripeteLoStessoFatto(epoca, professione)) {
                problems.add(nome + ": epoca e professione raccontano lo stesso fatto");
            }
            String carriera = indizi.get(2).path("testo").asText("").trim();
            for (int indice = 0; indice < 2; indice++) {
                String altro = indizi.get(indice).path("testo").asText("").trim();
                if (ripeteLoStessoFatto(altro, carriera)) {
                    problems.add(nome + ": indizio " + (indice + 1)
                            + " ripete il fatto della carriera");
                }
            }
        }

        assertThat(problems).as("banca indizi interrogabile").isEmpty();
    }

    @Test
    void leNonRisolteHannoSempreIlMotivo() throws Exception {
        JsonNode root = bank();
        for (JsonNode persona : root.path("nonRisolte")) {
            assertThat(persona.path("nome").asText("")).as("nome nella lista non risolte").isNotBlank();
            assertThat(persona.path("motivo").asText("")).as("motivo per %s", persona.path("nome").asText(""))
                    .isNotBlank();
        }
    }

    private JsonNode bank() throws Exception {
        ClassPathResource resource = new ClassPathResource("questions/celebrita-indizi.json");
        assertThat(resource.exists()).as("banca indizi versionata presente").isTrue();
        try (InputStream stream = resource.getInputStream()) {
            return mapper.readTree(stream);
        }
    }

    /**
     * Il controllo di N-22 non si ferma all'uguaglianza: due indizi ripetono lo
     * stesso fatto quando uno contiene l'altro, quando condividono un passaggio
     * di almeno sei parole consecutive, o quando condividono almeno quattro
     * parole piene e il 60 per cento delle parole dell'indizio più breve. Il
     * conteggio ignora le parole vuote, così un'inserzione («della quale») non
     * nasconde la copia; il solo lessico di ruolo («calciatore svedese»,
     * «nuotatore italiano») non arriva alla soglia: serve un fatto in comune.
     *
     * <p>Una parafrasi che cambia tutte le parole resta fuori dalla portata di un
     * controllo sul contenuto: per quella vale la revisione a campione.</p>
     */
    static boolean ripeteLoStessoFatto(String primo, String secondo) {
        String a = parole(primo);
        String b = parole(secondo);
        if (a.length() < 25 || b.length() < 25) return false;
        if (a.contains(b) || b.contains(a)) return true;

        List<String> pieneA = parolePiene(a);
        List<String> pieneB = parolePiene(b);
        int comuni = 0;
        for (String parola : pieneA) {
            if (pieneB.contains(parola)) comuni += 1;
        }
        int minimo = Math.min(pieneA.size(), pieneB.size());
        if (comuni >= 4 && minimo > 0 && (double) comuni / minimo >= 0.6) return true;

        return passaggioComune(a.split(" "), b.split(" ")) >= 6;
    }

    @Test
    void ilControlloRiconosceLeSovrapposizioniParziali() {
        String carriera = "Campione del mondo nel 2006 con la nazionale italiana, della quale è stato capitano.";

        assertThat(ripeteLoStessoFatto(carriera, carriera)).as("copia integrale").isTrue();
        assertThat(ripeteLoStessoFatto(
                "Novecento: un artista, pittore, regista.",
                "Un artista, pittore, regista.")).as("secolo più la professione").isTrue();
        assertThat(ripeteLoStessoFatto(
                "Ottocento: una pittrice messicana, celebre per i suoi autoritratti.",
                "Una pittrice messicana, celebre per i suoi autoritratti."))
                .as("epoca costruita sulla professione").isTrue();
        assertThat(ripeteLoStessoFatto(
                "Nel 2006 è diventato campione del mondo con la nazionale italiana, di cui è stato capitano.",
                carriera)).as("stessa frase con parole cambiate").isTrue();
        assertThat(ripeteLoStessoFatto(
                "Un dirigente sportivo ed ex calciatore svedese.",
                "Vincitore del Golden Foot nel 2012, è stato eletto calciatore svedese dell'anno in 12 occasioni."))
                .as("lessico di ruolo condiviso, fatto diverso").isFalse();
        assertThat(ripeteLoStessoFatto(
                "Nel 2020 ha vinto la Coppa del Mondo generale di sci alpino.",
                "Campionessa olimpica nel supergigante e nello slalom gigante a Milano Cortina 2026."))
                .as("fatti distinti").isFalse();
    }

    private static List<String> parolePiene(String testo) {
        Set<String> piene = new LinkedHashSet<>();
        for (String parola : testo.split(" ")) {
            if (parola.length() >= 4 && !PAROLE_VUOTE.contains(parola)) piene.add(parola);
        }
        return List.copyOf(piene);
    }

    private static int passaggioComune(String[] a, String[] b) {
        int migliore = 0;
        for (int i = 0; i < a.length; i++) {
            for (int j = 0; j < b.length; j++) {
                int k = 0;
                while (i + k < a.length && j + k < b.length && a[i + k].equals(b[j + k])) k += 1;
                migliore = Math.max(migliore, k);
            }
        }
        return migliore;
    }

    private static String parole(String value) {
        return fold(value).replaceAll("[^\\p{L}0-9]+", " ").trim();
    }

    private static final Set<String> PAROLE_VUOTE = Set.of(
            "di", "a", "da", "in", "con", "su", "per", "tra", "fra", "il", "lo", "la", "i", "gli", "le",
            "un", "uno", "una", "e", "ed", "che", "chi", "cui", "ha", "hanno", "nel", "nella", "nelle", "nei",
            "negli", "del", "della", "delle", "dei", "degli", "al", "alla", "alle", "allo", "ai", "agli", "si",
            "sono", "piu", "come", "dopo", "anche", "ma", "non", "o", "anni", "anno", "suo", "sua", "suoi",
            "sue", "fu", "essere", "stato", "stata", "stati", "state", "viene", "venne", "dalla", "dal", "dell",
            "all", "nell", "sull");

    /** Stesse regole di CelebrityImageService: nome, cognome e nomi corti svelano. */
    private static boolean mentionsName(String text, String name) {
        String haystack = fold(text);
        for (String token : fold(name).split("[^\\p{L}0-9]+")) {
            if (token.length() < 3 || PARTICLES.contains(token)) continue;
            if (Pattern.compile("(?<!\\p{L})" + Pattern.quote(token) + "(?!\\p{L})")
                    .matcher(haystack).find()) {
                return true;
            }
        }
        return false;
    }

    private static final Set<String> PARTICLES = Set.of(
            "de", "del", "della", "di", "da", "dos", "du", "la", "le",
            "van", "von", "jr", "sr", "ii", "iii", "iv");

    private static String fold(String value) {
        return Normalizer.normalize(value, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
    }
}
