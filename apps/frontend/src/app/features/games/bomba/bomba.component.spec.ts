import { TestBed } from "@angular/core/testing";
import { Bomba } from "./bomba.component";

describe("Bomba (TV)", () => {
  it("non mostra i valori finti mentre il tabellone non è pronto", async () => {
    await TestBed.configureTestingModule({ imports: [Bomba] }).compileComponents();
    const fixture = TestBed.createComponent(Bomba);
    fixture.componentRef.setInput("displayData", { active: true, cells: [], turn: "", secondsLeft: 0 });
    fixture.componentRef.setInput("timer", 0);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain("TABELLONE IN ARRIVO");
    expect(text).not.toContain("TOCCA A");
    expect(text).not.toContain("CASCELLE");
    expect(text).not.toContain("0 / 0");
    expect(fixture.nativeElement.querySelector(".bb-clock")).toBeNull();

    fixture.componentRef.setInput("displayData", {
      active: true,
      turn: "Anna",
      reading: true,
      cells: [
        { id: 1, label: "Roma", used: true },
        { id: 2, label: "Milano", used: false },
      ],
    });
    fixture.componentRef.setInput("timer", 30);
    fixture.detectChanges();

    const ready = fixture.nativeElement.textContent as string;
    expect(ready).toContain("TOCCA A");
    expect(ready).toContain("1 / 2 USATE");
    expect(fixture.nativeElement.querySelector(".bb-clock")?.textContent).toContain("30s");
  });
  it("annuncia la bomba presa e il turno scaduto", () => {
    const tv = new Bomba();

    expect(tv.eventText({ kind: "bomb", player: "Anna", label: "Roma" })).toContain("BOMBA");
    expect(tv.eventText({ kind: "bomb", player: "Anna", label: "Roma" })).toContain("Roma");
    expect(tv.eventText({ kind: "eliminated", player: "Bruno" })).toContain("TEMPO SCADUTO");
    expect(tv.eventText({ kind: "pick", player: "Carla", label: "Milano" })).toContain("Milano");
  });

  it("dice che le bombe disinnescate non costano nulla", () => {
    const tv = new Bomba();

    tv.displayData = { active: false, defused: true };
    expect(tv.defused).toBe(true);

    tv.displayData = { active: false, defused: false };
    expect(tv.defused).toBe(false);

    tv.displayData = { active: true, defused: true };
    expect(tv.defused).toBe(false);

    expect(tv.eventText({ kind: "defused", player: "Anna" })).toContain("DISINNESCATA");
  });

  it("mostra lo scoppio acceso dalla modalità, senza leggere l'orologio", () => {
    const tv = new Bomba();

    tv.displayData = { boom: { player: "Anna", label: "Roma" } };
    expect(tv.explosion).toEqual({ player: "Anna", label: "Roma" });

    // Un istante del server "fresco" non accende nulla: la TV non lo confronta
    // con il proprio orologio, che può essere sbagliato.
    tv.displayData = {
      boom: null,
      lastEvent: { kind: "bomb", player: "Anna", label: "Roma", at: Date.now() },
    };
    expect(tv.explosion).toBeNull();
  });
});
