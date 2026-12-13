'use strict';
/* global state, esc, $, ACTIONS, SECTIONS, keyHint */

/*
 * ⚙ CONFIG → HILFE: every area, button and option explained. Shortcuts are read live from the
 * user's own key bindings, so the help never shows outdated combos.
 */
const K = (a) => { const l = (state.input.keys[a] || []); return l.length ? l.map((c) => `<kbd>${esc(c)}</kbd>`).join(' / ') : '<i>nicht belegt</i>'; };

const HELP = () => [
  ['start', 'ÜBERBLICK – DAS FENSTER', `
    <p>Das Fenster besteht aus fünf Teilen:</p>
    <ul>
      <li><b>Titelleiste</b> (oben): Name und Version, <b>⚙ CONFIG</b> und die Fensterknöpfe.</li>
      <li><b>Seitenleiste</b> (links): alle Sessions als Liste, darunter die Knöpfe für neue Sessions.</li>
      <li><b>Tab-Leiste</b> (über dem Terminal): dieselben Sessions als Tabs, rechts die Knöpfe zum Teilen.</li>
      <li><b>Terminalbereich</b>: die Shell(s) der aktiven Session, auf Wunsch in mehrere Panes geteilt.</li>
      <li><b>Statusleiste</b> (unten): Zustand und Daten des gerade aktiven Panes.</li>
    </ul>
    <p>Eine <b>Session</b> ist ein Tab. Eine Session kann mehrere <b>Panes</b> enthalten – jedes Pane ist eine eigene Shell.
    Alles wird automatisch gespeichert und nach einem Neustart wiederhergestellt.</p>`],

  ['title', 'TITELLEISTE', `
    <ul>
      <li><b>&gt;_ TERMINAL v…</b> – Name und Version. Die ganze freie Fläche der Leiste dient zum Verschieben des Fensters; Doppelklick darauf maximiert.</li>
      <li><b>⚙ CONFIG</b> – öffnet/schließt die Einstellungen (${K('settings')}). Schließen auch mit <kbd>Esc</kbd> oder <b>CLOSE</b>.</li>
      <li><b>–</b> minimiert, <b>□</b> maximiert bzw. stellt wieder her.</li>
      <li><b>✕</b> beendet das Programm. Vorher kommt eine Rückfrage (<b>SYSTEM SHUTDOWN</b>). Alle Sessions, Splits, Verläufe und Ordner werden gespeichert und beim nächsten Start wiederhergestellt.</li>
      <li>Die Höhe der Leiste lässt sich am unteren Rand mit der Maus ziehen (siehe <b>LEISTEN</b>).</li>
    </ul>`],

  ['sessions', 'SEITENLEISTE – SESSIONS', `
    <ul>
      <li><b>SESSIONS 05</b> – Anzahl der offenen Sessions. <b>«</b> klappt die Leiste ein (${K('toggleSidebar')}); zum Ausklappen <b>»</b> links in der Tab-Leiste.</li>
      <li>Jeder Eintrag zeigt <b>Nummer</b>, <b>Name</b>, einen <b>Punkt</b> (türkis = Shell läuft, rot = beendet), <b>⊞2</b> = Anzahl der Panes, und darunter <b>Shell · Ordner</b> des aktiven Panes.</li>
      <li>Ein farbiger <b>•</b> hinter dem Namen heißt: In dieser Session ist neue Ausgabe erschienen, während du woanders warst.</li>
      <li><b>Klick</b> wechselt zur Session. <b>Doppelklick</b> benennt sie um (Enter = übernehmen, Esc = abbrechen).</li>
      <li><b>⏻ KILL</b> beendet die Session nach Rückfrage. Ihr Verlauf wandert ins Archiv und wird nicht wiederhergestellt.</li>
      <li><b>Ziehen</b> eines Eintrags sortiert um. Ein Pane (am Griff ⠿) auf einen Eintrag ziehen verschiebt es in diese Session, in den leeren Bereich gezogen wird es eine eigene Session.</li>
      <li><b>▲ / ▼</b> erscheinen, wenn die Liste länger als das Fenster ist – Klick scrollt, Gedrückthalten scrollt weiter. Mausrad und Scrollbalken gehen natürlich auch.</li>
      <li><b>+ NEW SESSION</b> öffnet eine neue Session mit der Standard-Shell im Ordner des aktiven Panes (${K('newTab')}).</li>
      <li><b>▾</b> daneben: Shell auswählen (PowerShell 7, Windows PowerShell, CMD, Git Bash, WSL – je nachdem, was installiert ist). Die Wahl wird zur neuen Standard-Shell.</li>
      <li><b>⇲ ÜBERNEHMEN</b> – siehe Kapitel <b>ÜBERNEHMEN</b>.</li>
      <li><b>OPEN ARCHIVE / DATA</b> öffnet den Datenordner im Explorer (Archiv, Verläufe, Wallpaper, Schriften, Einstellungen).</li>
      <li>Die <b>Breite</b> lässt sich am rechten Rand der Leiste ziehen.</li>
    </ul>`],

  ['tabs', 'TAB-LEISTE', `
    <ul>
      <li><b>Klick</b> auf einen Tab wechselt, <b>Doppelklick</b> benennt um. Ein Mittelklick tut absichtlich <i>nichts</i> – so schließt man nie versehentlich eine Session.</li>
      <li><b>+</b> am Ende öffnet eine neue Session.</li>
      <li>Bei vielen Tabs: <b>◀ / ▶</b> (Klick oder Gedrückthalten), der <b>Scrollbalken</b> unter den Tabs oder das <b>Mausrad</b> über der Leiste.</li>
      <li><b>Ziehen</b> eines Tabs: auf einen anderen Tab = umsortieren; an den Rand eines Panes im Terminalbereich = die ganze Session wird dort als Split eingefügt.</li>
      <li>Rechts: <b>SPLIT ▯▯</b> teilt nebeneinander (${K('splitRight')}), <b>SPLIT ▭</b> untereinander (${K('splitDown')}), <b>⏻ PANE</b> (nur bei mehreren Panes) beendet das aktive Pane (${K('closePane')}).</li>
      <li>Ein durchgestrichener Tab bedeutet: Die Shell darin wurde beendet.</li>
    </ul>`],

  ['panes', 'PANES – TEILEN, ZOOMEN, ANORDNEN', `
    <ul>
      <li>Das <b>aktive Pane</b> hat einen feinen Rahmen und oben links eine kleine Markierung. Die anderen werden leicht <b>gedimmt</b> (Stärke unter DISPLAY).</li>
      <li><b>◉</b> (oben rechts im Pane, bei Mouse-over): dieses Pane nie dimmen. Nochmal klicken hebt das auf.</li>
      <li><b>⠿</b> (Griff oben rechts): Pane ziehen – an den Rand eines anderen Panes (blaue Fläche zeigt wohin), auf einen Tab/Eintrag (in diese Session) oder in die leere Tab-Leiste (eigene Session). Die Shell läuft dabei einfach weiter.</li>
      <li><b>Trennlinie</b> zwischen Panes ziehen = Größe ändern, <b>Doppelklick</b> darauf = 50 : 50.</li>
      <li>Fokus wechseln: Klick ins Pane oder ${K('focusLeft')} ${K('focusRight')} ${K('focusUp')} ${K('focusDown')}.</li>
      <li><b>Zoom</b> (${K('zoomPane')}): das aktive Pane füllt kurz die ganze Fläche, die anderen laufen unsichtbar weiter. In der Statusleiste steht dann <b>ZOOM</b>. Nochmal drücken = zurück.</li>
      <li>Ein Pane schließen: ${K('closePane')} oder <b>⏻ PANE</b>. Das letzte Pane einer Session schließt die ganze Session.</li>
    </ul>`],

  ['work', 'ARBEITEN IM TERMINAL', `
    <h5>Kopieren &amp; Einfügen</h5>
    <ul>
      <li><b>Kopieren</b>: ${K('copy')}. <kbd>Ctrl+C</kbd> kopiert nur, wenn Text markiert ist – sonst bricht es wie gewohnt das laufende Programm ab.</li>
      <li><b>Einfügen</b>: ${K('paste')}.</li>
      <li><b>Rechtsklick</b>: je nach Einstellung (INPUT) Markierung kopieren bzw. einfügen, immer einfügen, ein Kontextmenü oder nichts.</li>
      <li><b>Mittlere Maustaste</b>: einfügen (abschaltbar).</li>
      <li>Werden <b>mehrere Zeilen</b> eingefügt, fragt TERMINAL vorher nach und zeigt eine Vorschau – jede Zeile würde sofort als eigener Befehl laufen.</li>
    </ul>
    <h5>Markieren</h5>
    <ul>
      <li>Ziehen markiert, <b>Doppelklick</b> ein Wort, <b>Dreifachklick</b> die Zeile, <b>Shift+Klick</b> erweitert die Markierung.</li>
      <li><b>Alt+Klick</b> setzt den Cursor in der Eingabezeile an diese Stelle.</li>
      <li>Alles markieren: ${K('selectAll')}. Optional: <b>MARKIEREN = KOPIEREN</b> (INPUT).</li>
    </ul>
    <h5>Suchen</h5>
    <ul>
      <li>${K('search')} öffnet die Suche im Verlauf des aktiven Panes. Markierter Text wird gleich übernommen.</li>
      <li><kbd>Enter</kbd> nächster Treffer, <kbd>Shift+Enter</kbd> vorheriger, <kbd>Esc</kbd> schließt. Die Zahl zeigt Treffer x von y.</li>
      <li><b>Aa</b> = Groß/Klein beachten, <b>W</b> = nur ganze Wörter, <b>.*</b> = regulärer Ausdruck.</li>
    </ul>
    <h5>Weiteres</h5>
    <ul>
      <li><b>Links</b> (http/https) öffnen mit <kbd>Ctrl</kbd>+Klick im Browser (einstellbar).</li>
      <li><b>Verlauf leeren</b>: ${K('clear')} – löscht den sichtbaren Verlauf, die Shell bleibt.</li>
      <li><b>Schriftgröße</b>: ${K('fontUp')} / ${K('fontDown')}, zurück: ${K('fontReset')}.</li>
      <li><b>Drag &amp; Drop</b> aus dem Explorer: ein Ordner öffnet eine neue Session dort, Dateien fügen ihren (bei Leerzeichen gequoteten) Pfad ein, Text wird eingefügt.</li>
      <li><b>Tab</b> vervollständigt Befehle, Parameter und Pfade (Menü oder Durchschalten, siehe SYNTAX). <kbd>↑</kbd> holt frühere Befehle – jedes Pane hat seinen eigenen Verlauf.</li>
      <li>Ist eine Shell beendet (z. B. mit <code>exit</code>), startet <kbd>Enter</kbd> sie im selben Ordner neu.</li>
      <li>Signalton (Bell) eines Programms: kurzes Aufblinken des Panes, Ton oder aus (INPUT).</li>
    </ul>`],

  ['status', 'STATUSLEISTE', `
    <ul>
      <li><b>● SHELL AKTIV</b> – die Shell im aktiven Pane läuft. <b>○ SHELL BEENDET</b> – sie wurde beendet (Enter startet neu).
        <br>Das hat <b>nichts mit Internet</b> zu tun – TERMINAL braucht keine Verbindung.</li>
      <li><b>WINDOWS POWERSHELL</b> usw. – die Shell des Panes; bei Splits zusätzlich <b>PANE 2/3</b>, bei gezoomtem Pane <b>ZOOM</b>.</li>
      <li><b>Pfad</b> – aktueller Ordner des Panes (wird live mitverfolgt).</li>
      <li><b>120×37 · 14PX</b> – Spalten × Zeilen des Panes und Schriftgröße.</li>
      <li><b>Uhrzeit</b>.</li>
    </ul>`],

  ['chrome', 'VOLLBILD, FOKUS-MODUS, LEISTEN', `
    <ul>
      <li><b>Vollbild</b> (${K('fullscreen')}): wie im Browser. Die Titelleiste verschwindet; fährt die Maus an den oberen Bildschirmrand, gleitet sie herein.</li>
      <li><b>Fokus-Modus</b> (${K('focusMode')}): blendet Titel-, Seiten-, Tab- und Statusleiste aus – nur noch das Terminal. Zusammen mit Vollbild ist alles weg. Beenden mit derselben Taste oder über das Rechtsklick-Menü.</li>
      <li><b>Seitenleiste</b> ein/aus: ${K('toggleSidebar')}, <b>«</b> / <b>»</b> oder DISPLAY → LEISTEN.</li>
      <li><b>Leisten ziehen</b>: rechter Rand der Seitenleiste (Breite), unterer Rand von Titel- und Tab-Leiste, oberer Rand der Statusleiste (Höhe). <b>Doppelklick</b> auf den Rand = Standardgröße.
        Unter DISPLAY → LEISTEN lässt sich das Ziehen sperren und alles zurücksetzen.</li>
      <li><b>UI-Skalierung</b> (ganze Oberfläche größer/kleiner): ${K('uiUp')} / ${K('uiDown')}, 100 %: ${K('uiReset')} – oder DISPLAY → UI-SKALIERUNG.</li>
    </ul>`],

  ['save', 'SPEICHERN, WIEDERHERSTELLEN, ARCHIV', `
    <ul>
      <li>TERMINAL speichert <b>automatisch alle paar Sekunden</b>: Sessions, Namen, Splits und ihre Größen, Ordner, die letzten 3.000 Zeilen jedes Panes und alle Einstellungen. Selbst nach einem Absturz fehlt fast nichts.</li>
      <li>Nach dem Neustart erscheint in jedem Pane <b>── RESTORED · Datum ──</b>, darunter startet die Shell neu im alten Ordner. Laufende Programme selbst können nicht überleben – nur ihre Ausgabe.</li>
      <li>Befehlsverlauf (<kbd>↑</kbd>) bleibt pro Pane erhalten (PowerShell, Bash).</li>
      <li>Beim Beenden einer Session/eines Panes landen Ausgabe und Verlauf im <b>Archiv</b>.</li>
      <li>Datenordner: <code>%APPDATA%\\Terminal</code> – <code>state.json</code> (mit Sicherung <code>.bak</code>), <code>archive</code>, <code>history</code>, <code>wallpapers</code>, <code>fonts</code>.</li>
    </ul>`],

  ['adopt', 'ÜBERNEHMEN AUS ANDEREN TERMINALS', `
    <ul>
      <li><b>⇲ ÜBERNEHMEN</b> listet offene Shells in anderen Fenstern (Windows Terminal, klassische Konsole, VS Code …).</li>
      <li>Links eine Shell wählen – rechts erscheinen Titel, Ordner und der sichtbare Inhalt.</li>
      <li><b>ÜBERNEHMEN</b> öffnet eine neue Session mit diesem Inhalt, im selben Ordner und mit derselben Shell. Laufende Programme bleiben im alten Fenster.</li>
      <li><b>ORIGINAL DANACH BEENDEN</b> schließt die alte Shell nach Rückfrage. <b>REFRESH</b> lädt die Liste neu.</li>
    </ul>`],

  ['cfg', 'CONFIG · THEMES &amp; EDITOR', `
    <h5>THEMES</h5>
    <ul>
      <li>Karte anklicken = Theme sofort aktiv. Jede Karte zeigt Hintergrund, Akzentfarben, eine Beispielzeile und die Terminalfarben.</li>
      <li><b>+ NEW THEME FROM CURRENT</b> öffnet den Editor mit einer Kopie des aktiven Themes.</li>
      <li><b>IMPORT JSON (CLIPBOARD)</b> übernimmt ein Theme aus der Zwischenablage (z. B. von jemandem per COPY JSON geteilt).</li>
      <li>Eigene Themes haben bei Mouse-over <b>EDIT</b> und <b>DEL</b>.</li>
    </ul>
    <h5>EDITOR</h5>
    <ul>
      <li><b>NAME</b>, dann jede Farbe per Farbfeld: <b>INTERFACE</b> (Hintergrund, Panels, Rahmen, Text, gedämpfter Text, Akzent 1/2, Warnfarbe, OK-Farbe), <b>TERMINAL</b> (Hinter-/Vordergrund, Cursor, Markierung) und die 16 <b>ANSI-Farben</b>.</li>
      <li><b>NEON GLOW</b> (Leuchtschein) und <b>SCANLINES</b> (Röhrenmonitor-Linien).</li>
      <li>Alles ist sofort live sichtbar. <b>SAVE</b> speichert (eingebaute Themes bleiben unverändert – es entsteht ein eigenes), <b>SAVE AS NEW</b> als Kopie, <b>COPY JSON</b> zum Teilen, <b>DISCARD</b> verwirft.</li>
    </ul>`],

  ['cfg2', 'CONFIG · SYNTAX', `
    <ul>
      <li>Färbt beim Tippen Befehle, Parameter, Strings, Variablen usw. (PowerShell) und den Prompt (PowerShell, Bash, CMD). Die Vorschau oben zeigt das Ergebnis.</li>
      <li><b>PRESET</b>: THEME (folgt dem Theme), NEON, MINIMAL, CLASSIC.</li>
      <li><b>SYNTAX-FARBEN</b>, <b>PROMPT EINFÄRBEN</b>, <b>GIT-BRANCH IM PROMPT</b> einzeln an/aus.</li>
      <li><b>TAB-TASTE</b>: Menü mit allen Treffern oder Durchschalten. <b>VORSCHLÄGE BEIM TIPPEN</b>: grau inline (→ übernimmt), als Liste oder aus (braucht PowerShell 7). <b>GROSS/KLEIN IGNORIEREN</b>.</li>
      <li>Jede Zeile: Farbquelle (Theme-Farbe, ANSI-Farbe oder <b>EIGENE FARBE …</b>), <b>B</b> fett, <b>I</b> kursiv.</li>
      <li>Änderungen greifen beim nächsten Prompt – einfach <kbd>Enter</kbd> drücken. Eigene Prompts (oh-my-posh, starship) bleiben unangetastet. <b>ADMIN</b> erscheint in Sessions mit Administratorrechten.</li>
    </ul>`],

  ['cfg3', 'CONFIG · FX (ANIMIERTE HINTERGRÜNDE)', `
    <ul>
      <li>20 Effekte (Neuro-Links, Glitch, Data Rain, Radar, Warp, Aurora …) – nur im Terminalbereich, hinter dem Text. <b>NONE</b> schaltet ab.</li>
      <li><b>SICHTBARKEIT</b> (Deckkraft), <b>TEMPO</b>, <b>DICHTE</b> (Anzahl der Elemente), <b>BILDRATE</b> (24 sparsam, 30, 60 flüssig).</li>
      <li><b>THEME-FARBEN NUTZEN</b>: Farben folgen dem Theme. Abgeschaltet lassen sich <b>FARBE 1</b> und <b>FARBE 2</b> frei wählen.</li>
      <li>Läuft nicht, solange das Fenster minimiert ist – kostet dann nichts.</li>
    </ul>`],

  ['cfg4', 'CONFIG · INPUT (TASTEN &amp; MAUS)', `
    <ul>
      <li><b>RECHTSKLICK</b>: SMART (Markierung kopieren, sonst einfügen), IMMER EINFÜGEN, KONTEXTMENÜ, NICHTS.</li>
      <li><b>MITTLERE TASTE</b>: einfügen oder nichts. <b>LINKS ÖFFNEN</b>: Ctrl+Klick, einfacher Klick oder nie.</li>
      <li><b>MARKIEREN = KOPIEREN</b>: alles Markierte landet sofort in der Zwischenablage.</li>
      <li><b>SCROLL-TEMPO</b> fürs Mausrad, <b>WORTGRENZEN</b>: welche Zeichen ein Wort beim Doppelklick beenden.</li>
      <li><b>WARNUNG BEI MEHRZEILIGEM EINFÜGEN</b>, <b>SIGNALTON</b> (blinken, Ton, aus), <b>VERLAUF</b> (wie viele Zeilen jedes Pane behält).</li>
      <li><b>RENDERING</b>: GPU (WebGL, schnell, Standard) oder DOM (falls die Grafik Probleme macht). Fällt die GPU aus, schaltet TERMINAL selbst um.</li>
      <li><b>TASTENKOMBINATIONEN</b>: <b>+</b> klicken, Kombination drücken – fertig. <b>✕</b> am Kürzel entfernt es. Jede Kombination gehört nur zu einer Aktion; bei Doppelbelegung wird sie der alten automatisch weggenommen (Hinweis erscheint).
        Kürzel brauchen <kbd>Ctrl</kbd> oder <kbd>Alt</kbd> (oder eine F-Taste), damit beim normalen Tippen nichts verloren geht. <kbd>Esc</kbd> bricht die Aufnahme ab.</li>
      <li><b>RESET INPUT</b> stellt alle Tasten und Maus-Einstellungen wieder her.</li>
    </ul>`],

  ['cfg5', 'CONFIG · WALLPAPER &amp; DISPLAY', `
    <h5>WALLPAPER</h5>
    <ul>
      <li><b>+ BILD WÄHLEN …</b> fügt ein eigenes Bild hinzu (es wird in den Datenordner kopiert). Presets sind generierte Hintergründe in den Theme-Farben. <b>NONE</b> = aus, <b>DEL</b> (Mouse-over) löscht ein Bild.</li>
      <li><b>ABDUNKELN</b>, <b>UNSCHÄRFE</b>, <b>DARSTELLUNG</b> (füllen, einpassen, kacheln, zentriert), <b>BEREICH</b> (nur Terminal oder ganzes Fenster).</li>
    </ul>
    <h5>DISPLAY</h5>
    <ul>
      <li><b>FONT</b>: jede installierte Schrift (Liste beim Tippen) – die Vorschau darunter zeigt sie sofort. <b>GRÖSSE</b>, <b>ZEILENHÖHE</b>, <b>ZEICHENABSTAND</b>, <b>STÄRKE</b> normal und fett.</li>
      <li><b>UI-SCHRIFT</b> (Schrift der Oberfläche) und <b>UI-SKALIERUNG</b>.</li>
      <li><b>+ SCHRIFT IMPORTIEREN</b>: eigene TTF/OTF/WOFF-Dateien; <b>NUTZEN</b> setzt sie als Terminalschrift, <b>DEL</b> entfernt sie.</li>
      <li><b>CURSOR</b>: Balken, Block oder Unterstrich, blinkend oder nicht.</li>
      <li><b>EFFEKTE</b>: Scanlines und Neon-Glow wie im Theme, immer an oder aus. <b>INAKTIVE PANES DIMMEN</b>: 0 % = gar nicht.</li>
      <li><b>LEISTEN</b>: Seitenleiste anzeigen, mit der Maus anpassbar, Höhen per Regler, <b>VOLLBILD</b>, <b>FOKUS-MODUS</b>, <b>LEISTEN ZURÜCKSETZEN</b>.</li>
      <li><b>RESET DISPLAY</b> setzt diesen ganzen Bereich zurück.</li>
    </ul>`],

  ['shells', 'SHELLS &amp; PROGRAMME', `
    <ul>
      <li>Unterstützt werden <b>PowerShell 7</b>, <b>Windows PowerShell</b>, <b>CMD</b>, <b>Git Bash</b> und <b>WSL</b> – angezeigt wird, was installiert ist.</li>
      <li>Alle Konsolen laufen in <b>UTF-8</b>: Umlaute, €, Emoji und asiatische Schriftzeichen werden korrekt dargestellt – auch in nano, vim, git, node oder Python.</li>
      <li>Vollbild-Programme wie <b>nano</b>, <b>vim</b>, <b>less</b>, <b>htop</b> oder Claude Code funktionieren normal, auch beim Ändern der Fenstergröße.</li>
      <li>Tipp: In vim ist <kbd>Ctrl+V</kbd> die Blockauswahl, in nano „Seite runter“. Standardmäßig fügt <kbd>Ctrl+V</kbd> ein – wer das in solchen Programmen braucht, entfernt <kbd>Ctrl+V</kbd> unter INPUT → EINFÜGEN (<kbd>Ctrl+Shift+V</kbd> bleibt).</li>
    </ul>`],

  ['keys', 'ALLE TASTENKÜRZEL (DEINE AKTUELLE BELEGUNG)', () => `
    <table class="hk">${ACTIONS.map(([a, label]) => `<tr><td>${label}</td><td>${K(a)}</td></tr>`).join('')}
      <tr><td>TAB-VERVOLLSTÄNDIGUNG</td><td><kbd>Tab</kbd> / <kbd>Shift+Tab</kbd></td></tr>
      <tr><td>EINSTELLUNGEN SCHLIESSEN, SUCHE SCHLIESSEN, DIALOG ABBRECHEN</td><td><kbd>Esc</kbd></td></tr>
      <tr><td>RÜCKFRAGE BESTÄTIGEN / ABLEHNEN</td><td><kbd>Y</kbd> / <kbd>N</kbd> (Enter = gewählter Knopf, Standard ist Abbrechen)</td></tr>
    </table>
    <p class="ed-note">Ändern unter ⚙ CONFIG → INPUT.</p>`],

  ['trouble', 'TIPPS &amp; PROBLEMLÖSUNG', `
    <ul>
      <li><b>Schrift sieht falsch aus / Zeichen verrutschen</b>: DISPLAY → FONT auf „Cascadia Mono“ stellen, ggf. RESET DISPLAY.</li>
      <li><b>Grafikfehler</b>: INPUT → RENDERING auf DOM.</li>
      <li><b>Sehr große Texte in Git Bash einfügen</b> (z. B. in <code>cat &gt; datei</code>) kann Zeichen verlieren – das ist eine Grenze von Git Bash unter Windows, nicht von TERMINAL. In PowerShell und CMD kommt alles an.</li>
      <li><b>Fenster nicht sichtbar</b> (z. B. nach Abstecken eines Monitors): TERMINAL öffnet sich dann automatisch auf dem Hauptbildschirm.</li>
      <li><b>Etwas verstellt?</b> Jeder Bereich hat ein RESET. Notfalls im Datenordner <code>state.json</code> durch <code>state.json.bak</code> ersetzen.</li>
      <li><b>Admin-Rechte</b>: TERMINAL als Administrator starten – der Prompt zeigt dann <b>ADMIN</b>.</li>
    </ul>`],
];

function renderHelp(body) {
  const list = HELP();
  body.innerHTML = `
    <div class="help-top"><input id="hlpQ" placeholder="HILFE DURCHSUCHEN … (z. B. kopieren, split, vollbild)" spellcheck="false">
      <button class="btn-ghost" id="hlpAll">ALLE AUF</button><button class="btn-ghost" id="hlpNone">ALLE ZU</button></div>
    <div id="hlpList">${list.map(([id, title, html]) => `<details class="hlp" data-id="${id}"${id === 'start' ? ' open' : ''}><summary>${title}</summary><div class="hlp-b">${typeof html === 'function' ? html() : html}</div></details>`).join('')}</div>
    <div id="hlpNo" class="ed-note hidden">Nichts gefunden.</div>`;
  const q = body.querySelector('#hlpQ');
  q.addEventListener('keydown', (e) => e.stopPropagation());
  q.addEventListener('input', () => {
    const s = q.value.trim().toLowerCase();
    let any = false;
    body.querySelectorAll('.hlp').forEach((d) => {
      const hit = !s || d.textContent.toLowerCase().includes(s);
      d.classList.toggle('hidden', !hit);
      if (s) d.open = hit;
      any = any || hit;
    });
    $('#hlpNo').classList.toggle('hidden', any);
  });
  body.querySelector('#hlpAll').onclick = () => body.querySelectorAll('.hlp:not(.hidden)').forEach((d) => { d.open = true; });
  body.querySelector('#hlpNone').onclick = () => body.querySelectorAll('.hlp').forEach((d) => { d.open = false; });
  body.onclick = null; body.oninput = null;
}

SECTIONS.help = 'HILFE';
(function addHelpTab() {
  const nav = document.querySelector('#settings .st-tabs');
  if (!nav || nav.querySelector('[data-st="help"]')) return;
  const b = document.createElement('button');
  b.dataset.st = 'help';
  b.textContent = 'HILFE';
  nav.append(b);
})();
