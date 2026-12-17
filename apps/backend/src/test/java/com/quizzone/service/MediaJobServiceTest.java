package com.quizzone.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Path;
import java.util.List;
import java.util.function.Function;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class MediaJobServiceTest {

    @TempDir
    Path root;

    private final MediaCheckService check = mock(MediaCheckService.class);

    private MediaJobService service(boolean profileOk, boolean toolsOk, Function<MediaJobService.JobDef, List<String>> launcher) {
        when(check.snapshot()).thenReturn(MediaCheckService.Result.empty());
        return new MediaJobService(root, profileOk, toolsOk, check, launcher);
    }

    @Test
    void soloProfiliLocaleOKit() {
        assertThat(MediaJobService.profileAllowed("local")).isTrue();
        assertThat(MediaJobService.profileAllowed("kit")).isTrue();
        assertThat(MediaJobService.profileAllowed("")).isTrue();
        assertThat(MediaJobService.profileAllowed("prod")).isFalse();
        assertThat(MediaJobService.profileAllowed("cloud")).isFalse();
        assertThat(MediaJobService.profileAllowed("prod,local")).isFalse();
    }

    @Test
    void laListaDeiLavoriEFissaESonoTuttiNpmRun() {
        List<MediaJobService.JobDef> jobs = MediaJobService.JOBS;
        assertThat(jobs).isNotEmpty();
        assertThat(jobs.stream().map(MediaJobService.JobDef::id).distinct().count()).isEqualTo(jobs.size());
        assertThat(jobs).allSatisfy(job -> assertThat(job.command()).startsWith("npm run "));
    }

    @Test
    void senzaStrumentiONInCloudINonDisponibile() {
        MediaJobService withoutTools = service(true, false, job -> List.of("node", "-v"));
        assertThat(withoutTools.status().available()).isFalse();
        assertThatThrownBy(() -> withoutTools.start("karaoke-testi"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("non disponibile");

        MediaJobService inCloud = service(false, true, job -> List.of("node", "-v"));
        assertThat(inCloud.status().available()).isFalse();
        assertThatThrownBy(() -> inCloud.start("karaoke-testi"))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void unLavoroSconosciutoNonParte() {
        MediaJobService jobs = service(true, true, job -> List.of("node", "-v"));
        assertThatThrownBy(() -> jobs.start("rm -rf /"))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void unLavoroAllaVoltaConLogERilancioDelControllo() throws Exception {
        MediaJobService jobs = service(true, true,
                job -> List.of("node", "-e", "console.log('riga-uno'); setTimeout(() => console.log('fine'), 250)"));
        assertThat(jobs.status().available()).isTrue();

        jobs.start("karaoke-testi");
        assertThatThrownBy(() -> jobs.start("scarica-musica"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("corso");

        MediaJobService.Status end = awaitIdle(jobs);
        assertThat(end.state()).isEqualTo("DONE");
        assertThat(end.exitCode()).isZero();
        assertThat(end.log()).contains("riga-uno", "fine");
        verify(check, timeout(2000)).check(anyBoolean(), org.mockito.ArgumentMatchers.eq(true));
    }

    @Test
    void annullaFermaIlLavoro() throws Exception {
        MediaJobService jobs = service(true, true,
                job -> List.of("node", "-e", "console.log('avviato'); setTimeout(() => {}, 10000)"));
        jobs.start("scarica-musica");
        for (int i = 0; i < 60 && !jobs.status().log().contains("avviato"); i++) Thread.sleep(50);
        assertThat(jobs.status().log()).contains("avviato");

        jobs.cancel();
        MediaJobService.Status end = awaitIdle(jobs);
        assertThat(end.state()).isEqualTo("CANCELLED");
        assertThat(end.activeJob()).isNull();
    }

    private MediaJobService.Status awaitIdle(MediaJobService jobs) throws Exception {
        for (int i = 0; i < 160; i++) {
            MediaJobService.Status status = jobs.status();
            if (status.activeJob() == null && !"RUNNING".equals(status.state())) return status;
            Thread.sleep(50);
        }
        throw new AssertionError("lavoro non terminato: " + jobs.status());
    }
}
