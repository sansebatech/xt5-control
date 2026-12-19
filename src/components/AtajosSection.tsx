import { AppFooter } from './AppFooter';

const M_SHORTCUTS: Array<[string, string]> = [
  ['Mantener apretado', 'Enciende / apaga el monopatín'],
  ['1', 'Cambia de modo (Caminar → Eco → D → S)'],
  ['2', 'Activa / desactiva el motor delantero'],
  ['3', 'Cambia entre km y millas'],
  ['4', 'Prende / apaga el zero start'],
  ['5', 'Prende / apaga el control de crucero'],
  ['6', 'Cambia entre trip y odómetro'],
  ['9', 'Muestra C0 en pantalla para vincular un tag NFC'],
];

const BRAKE_SHORTCUTS: Array<[string, string, boolean?]> = [
  ['5 + freno', 'Prende / apaga el limitador de 25 km/h en modo S'],
  ['8 + freno', 'Reinicio de fábrica: también desvincula los tags NFC. No usarlo en pruebas.', true],
  ['10 + freno', 'Reinicia / vuelve a encender el limitador'],
  ['11 + freno', 'Igual que 10'],
];

export function AtajosSection() {
  return (
    <div className="cc-page atajos-page">
      <div className="cc-page__inner">
        <header className="cc-page-head">
          <div>
            <p className="cc-kicker">Botonera M</p>
            <h1>Atajos del XT5</h1>
            <p className="cc-lead">
              Combinaciones de la botonera física para tener siempre a mano. La botonera no se maneja por
              Bluetooth: la app solo refleja los cambios cuando el scooter los aplica.
            </p>
          </div>
        </header>

        <div className="shortcut-layout">
          <section className="inst-panel shortcut-panel" aria-labelledby="atajos-m-title">
            <div className="inst-panel__head">
              <div>
                <p className="cc-kicker">Un solo botón</p>
                <h2 id="atajos-m-title">Botón M</h2>
              </div>
              <span className="inst-tag">8 atajos</span>
            </div>
            <table className="cc-table">
              <thead>
                <tr>
                  <th scope="col">Toques</th>
                  <th scope="col">Qué hace</th>
                </tr>
              </thead>
              <tbody>
                {M_SHORTCUTS.map(([gesture, action]) => (
                  <tr key={gesture}>
                    <td className="cc-table__key">{gesture}</td>
                    <td>{action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="inst-panel shortcut-panel" aria-labelledby="atajos-brake-title">
            <div className="inst-panel__head">
              <div>
                <p className="cc-kicker">Con el freno apretado</p>
                <h2 id="atajos-brake-title">Freno + M</h2>
              </div>
              <span className="inst-tag">4 atajos</span>
            </div>
            <table className="cc-table">
              <thead>
                <tr>
                  <th scope="col">Toques</th>
                  <th scope="col">Qué hace</th>
                </tr>
              </thead>
              <tbody>
                {BRAKE_SHORTCUTS.map(([gesture, action, danger]) => (
                  <tr key={gesture} className={danger ? 'is-danger' : ''}>
                    <td className="cc-table__key">{gesture}</td>
                    <td>{action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>

        <div className="cc-alert cc-alert--warn shortcut-warning" role="note">
          <strong>Cuidado con 8 + freno.</strong> Es reinicio de fábrica y desvincula los tags NFC. Para pruebas,
          evitar esa combinación.
        </div>

        <p className="cc-note">
          Referencia rápida tomada de las combinaciones conocidas de la botonera M. Si encontrás otra combinación,
          probala con el scooter quieto y anotá qué cambia en Estado.
        </p>

        <AppFooter />
      </div>
    </div>
  );
}
