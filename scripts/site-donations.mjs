// Página dedicada de donaciones voluntarias (ES/EN), destacada en el sitio.

const ALIASES = [
  { id: 'mercadopago', provider: 'Mercado Pago', alias: 'ignasanse', address: false },
  { id: 'astropay', provider: 'AstroPay', alias: 'isanseba', address: false },
  { id: 'usdt', provider: 'USDT', alias: '0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80', address: true },
];

export function renderDonationsPage(ctx, lang) {
  const es = lang === 'es';
  const copy = es
    ? {
        kicker: 'Donaciones voluntarias',
        h1: 'Apoyá el desarrollo de XT5 Control',
        lead: 'XT5 Control es una app open source (MIT), gratis y sin cuentas ni suscripciones. Si te sirve, podés apoyar el mantenimiento con una donación voluntaria: copiá un alias o una dirección y transferí desde tu billetera o exchange.',
        facts: [
          ['100 % opcional', 'la app funciona completa sin donar'],
          ['Sin publicidad', 'ni funciones pagas ni suscripciones'],
          ['Código MIT', 'abierto en GitHub para todos'],
        ],
        title: 'Gratis, sin cuentas ni suscripciones',
        p1: 'No hay funciones pagas ni publicidad dentro de la app. El código sigue disponible en GitHub para que cualquiera lo use, lo revise o lo mejore. Las donaciones ayudan a sostener el tiempo de desarrollo, las pruebas y las mejoras del proyecto.',
        p2: 'No usamos links de pago ni guardamos datos de tarjetas: solo alias o direcciones para transferir directamente entre cuentas o billeteras.',
        bullets: [
          ['Transferencia directa', 'Copiá un alias o la dirección de USDT y transferí desde la app de tu banco, billetera o exchange.'],
          ['Proyecto independiente', 'No estamos afiliados a Vortex ni MAXWHEEL; las marcas pertenecen a sus dueños.'],
        ],
        methodsKicker: 'Cómo colaborar',
        methodsTitle: 'Elegí un alias o una dirección',
        methodsNote: 'Tocá el botón para copiar y pegarlo en tu billetera o app de pagos.',
        stepsTitle: '¿Cómo donar?',
        steps: [
          ['1', 'Copiá', 'Elegí Mercado Pago, AstroPay o USDT y copiá el alias o la dirección con el botón naranja.'],
          ['2', 'Transferí', 'Hacelo desde tu banco, billetera o exchange. No hay links de pago ni cobros automáticos.'],
          ['3', 'Listo', 'No hace falta registrarse ni crear una cuenta. Gracias por apoyar el proyecto open source.'],
        ],
        aliasLabel: 'Alias',
        astroHint: 'Usuario y alias',
        usdtHint: 'Ethereum (ERC20), Polygon (MATIC) y BEP20',
        copyAlias: 'Copiar alias',
        copyAddress: 'Copiar dirección',
        copiedAlias: 'Copiado ✓',
        copiedAddress: 'Dirección copiada ✓',
        noteTitle: 'Sobre las donaciones',
        note: 'Mercado Pago, AstroPay y USDT son servicios externos al proyecto; la donación es voluntaria y no desbloquea funciones ni crea una suscripción. No hay backend propio ni cuentas de usuario.',
        repo: 'Ver en GitHub',
        downloads: 'Ir a descargas',
      }
    : {
        kicker: 'Voluntary donations',
        h1: 'Support XT5 Control development',
        lead: 'XT5 Control is a free open source app (MIT) with no accounts or subscriptions. If it helps you, you can support maintenance with a voluntary donation: copy an alias or address and transfer from your wallet or exchange.',
        facts: [
          ['100% optional', 'the app works fully without donating'],
          ['No ads', 'no paid features or subscriptions'],
          ['MIT code', 'open on GitHub for everyone'],
        ],
        title: 'Free, with no accounts or subscriptions',
        p1: 'There are no paid features or ads inside the app. The code stays available on GitHub for anyone to use, review or improve. Donations help sustain development time, testing and project improvements.',
        p2: 'We do not use payment links or store card details: only aliases or addresses so you can transfer directly between accounts or wallets.',
        bullets: [
          ['Direct transfer', 'Copy an alias or the USDT address and transfer from your bank app, wallet or exchange.'],
          ['Independent project', 'We are not affiliated with Vortex or MAXWHEEL; brands belong to their owners.'],
        ],
        methodsKicker: 'How to help',
        methodsTitle: 'Pick an alias or an address',
        methodsNote: 'Tap the button to copy and paste it into your wallet or payment app.',
        stepsTitle: 'How to donate',
        steps: [
          ['1', 'Copy', 'Choose Mercado Pago, AstroPay or USDT and copy the alias or address with the orange button.'],
          ['2', 'Transfer', 'Send it from your bank, wallet or exchange. There are no payment links or automatic charges.'],
          ['3', 'Done', 'No sign-up or account needed. Thank you for supporting the open source project.'],
        ],
        aliasLabel: 'Alias',
        astroHint: 'User and alias',
        usdtHint: 'Ethereum (ERC20), Polygon (MATIC) and BEP20',
        copyAlias: 'Copy alias',
        copyAddress: 'Copy address',
        copiedAlias: 'Copied ✓',
        copiedAddress: 'Address copied ✓',
        noteTitle: 'About donations',
        note: 'Mercado Pago, AstroPay and USDT are services external to the project; donating is voluntary and does not unlock features or create a subscription. There is no own backend or user account.',
        repo: 'View on GitHub',
        downloads: 'Go to downloads',
      };

  const aliasItems = ALIASES.map((item) => {
    const label = item.id === 'astropay' ? copy.astroHint : item.id === 'usdt' ? copy.usdtHint : copy.aliasLabel;
    const btnLabel = item.address ? copy.copyAddress : copy.copyAlias;
    const doneLabel = item.address ? copy.copiedAddress : copy.copiedAlias;
    return `
              <div class="alias-item">
                <span class="alias-info"><b>${item.provider}</b><small>${label}</small></span>
                <code class="alias-value${item.address ? ' is-address' : ''}">${item.alias}</code>
                <button class="alias-copy" type="button" data-copy-alias="${item.alias}" data-label="${btnLabel}" data-copied="${doneLabel}">${btnLabel}</button>
              </div>`;
  }).join('');

  return `
      <div class="donations-page">
        <section class="donations-hero">
          <div class="donations-hero__copy">
            <span class="kicker">${ctx.I.heart} ${copy.kicker}</span>
            <h1>${copy.h1}</h1>
            <p class="lead">${copy.lead}</p>
            <ul class="hero-facts">
              ${copy.facts.map(([b, t]) => `<li><b>${b}</b> · ${t}</li>`).join('\n              ')}
            </ul>
          </div>
          <div class="donations-hero__icon" aria-hidden="true">${ctx.I.heart}</div>
        </section>

        <section data-reveal>
          <div class="split donations-methods">
            <div class="split__copy">
              <span class="kicker">${copy.methodsKicker}</span>
              <h2>${copy.title}</h2>
              <p>${copy.p1}</p>
              <p>${copy.p2}</p>
              <ul class="feature-list">
                ${copy.bullets
                  .map(([title, text]) => `<li>${ctx.I.check}<span><b>${title}:</b> ${text}</span></li>`)
                  .join('\n                ')}
              </ul>
            </div>
            <div class="donations-panel">
              <div class="donations-panel__head">
                <span class="kicker">${copy.methodsKicker}</span>
                <h2>${copy.methodsTitle}</h2>
                <p class="fine">${copy.methodsNote}</p>
              </div>
              <div class="donate-list" id="donar">
${aliasItems}
              </div>
            </div>
          </div>
        </section>

        <section data-reveal>
          <div class="section-head">
            <div>
              <span class="kicker">${copy.stepsTitle}</span>
              <h2>${copy.stepsTitle}</h2>
            </div>
          </div>
          <div class="grid grid--3 donations-steps">
            ${copy.steps
              .map(
                ([n, title, text]) =>
                  `<article class="card"><span class="card-tag">${n}</span><h3>${title}</h3><p>${text}</p></article>`,
              )
              .join('\n            ')}
          </div>
        </section>

        <section data-reveal>
          <div class="panel changelog-note donations-note">
            <div>
              <h2>${copy.noteTitle}</h2>
              <p>${copy.note}</p>
            </div>
            <div class="actions">
              <a class="btn btn--small" href="${ctx.repo}" target="_blank" rel="noopener" data-track="github">${ctx.I.github}<span>${copy.repo}</span></a>
              <a class="btn btn--small btn--ghost" href="${ctx.rel('downloads')}" data-nav>${ctx.I.download}<span>${copy.downloads}</span></a>
            </div>
          </div>
        </section>
      </div>
    `;
}
