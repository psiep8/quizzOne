package com.quizzone.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.io.OutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;

/**
 * Esegue il controllo locale con {@link MediaCheckService} e stampa in JSON la
 * simulazione delle serate e l'eventuale problema delle scelte bonus.
 *
 * <p>La CLI Node la usa per parlare con lo stesso generatore reale del
 * pannello, senza una copia delle regole.</p>
 */
public final class MediaCheckSimulationCli {

    private MediaCheckSimulationCli() {
    }

    public static void main(String[] args) throws Exception {
        String rootArg = args.length > 0 ? args[0] : System.getProperty("quizzone.root", ".");
        Path root = Path.of(rootArg).toAbsolutePath().normalize();
        PrintStream originalOut = System.out;
        MediaCheckService.Result result;
        try {
            System.setOut(new PrintStream(OutputStream.nullOutputStream(), true, StandardCharsets.UTF_8));
            result = new MediaCheckService(root, false).runNow(false);
        } finally {
            System.setOut(originalOut);
        }
        ObjectMapper mapper = new ObjectMapper();
        ObjectNode out = mapper.createObjectNode();
        out.set("simulation", mapper.valueToTree(result.simulation()));
        result.verdictIssues().stream()
                .filter(issue -> issue.startsWith("bonus scelte:"))
                .findFirst()
                .ifPresent(issue -> out.put("bonusScelteIssue", issue));
        System.out.println(mapper.writeValueAsString(out));
    }
}
