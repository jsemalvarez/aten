import type { Metadata } from 'next';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './despiece.css';
import Despiece from './Despiece';
import Logo from './Logo';

export const metadata: Metadata = {
  title: 'ATEN · Asistente Técnico Naval — Prototipo de landing',
  description: 'El legajo técnico de cada barco: estructura, sistemas y componentes, con sus planos y su historial de fallas.',
};

// Landing v1: el barco en despiece. Cinco láminas sobre un mismo dibujo que cambia con el scroll.
export default function LandingV1() {
  return (
    <>
      <header className="top">
        <a className="brand" href="#">
          <span className="logo-box">
            <Logo />
          </span>
        </a>
        <nav className="nav">
          <a href="#despiece" data-ir="1">Cómo funciona</a>
          <a href="#contacto">Contacto</a>
          <a className="btn btn-primary" href="#ingresar">Ingresar</a>
        </nav>
      </header>

      <main>
        <section className="track" id="despiece">
          <div className="stage">
            <canvas id="ship3d" aria-hidden="true"></canvas>
            <svg id="overlay" aria-hidden="true"></svg>

            <article className="step hero is-active" data-step="0" data-side="left">
              <div className="hero-head">
                <div className="hero-id">
                  <h1 className="hero-title">ATEN</h1>
                  <p className="hero-sub">Asistente Técnico Naval</p>
                  <span className="hero-rule" aria-hidden="true"></span>
                </div>
                <div className="hero-intro">
                  <p>Estructura, sistemas y componentes de cada barco, con sus planos y su historial de fallas. Lo que se registra a bordo se consulta en tierra.</p>
                  <div className="ctas">
                    <a className="btn btn-primary" href="#contacto">Solicitar una demostración <span aria-hidden="true">→</span></a>
                    <a className="btn btn-outline" href="#despiece" data-ir="1">Cómo funciona</a>
                  </div>
                </div>
              </div>
              <div className="hero-body">
                {/* Lugar del barco: lo dibuja el canvas */}
                <div className="hero-ship" aria-hidden="true"></div>
                <div className="hero-side">
                  <ul className="hero-key">
                    <li><i className="sw"></i>Sistema eléctrico · relevado</li>
                    <li><i className="sw sw-p"></i>Resto del barco · por relevar</li>
                  </ul>
                  <p className="hint"><i aria-hidden="true"></i>Deslice para ver el despiece</p>
                </div>
              </div>
            </article>

            <article className="step" data-step="1" data-side="right">
              <span className="chip chip-o">Estructura</span>
              <h2>El legajo técnico de <span className="o">cada&nbsp;barco.</span></h2>
              <span className="h-rule" aria-hidden="true"></span>
              <p>Cada parte del barco, con sus planos. Lo que falla en navegación queda registrado donde corresponde, y al llegar a puerto se sabe qué reparar primero.</p>
              {/* Índice del legajo: los números coinciden con las marcas del dibujo */}
              <ol className="indice">
                <li data-parte="1"><b>1</b><span className="ix-txt"><span className="ix-name">Superestructura</span><span className="ix-desc">Puente, habilitación y mástil</span></span><span className="ix-go">Planos <i aria-hidden="true">→</i></span></li>
                <li data-parte="2"><b>2</b><span className="ix-txt"><span className="ix-name">Equipos de cubierta</span><span className="ix-desc">Pórtico, tambor de red y guinches</span></span><span className="ix-go">Planos <i aria-hidden="true">→</i></span></li>
                <li data-parte="3"><b>3</b><span className="ix-txt"><span className="ix-name">Casco</span><span className="ix-desc">Líneas de forma, cuadernas y bodega</span></span><span className="ix-go">Planos <i aria-hidden="true">→</i></span></li>
                <li data-parte="4"><b>4</b><span className="ix-txt"><span className="ix-name">Propulsión</span><span className="ix-desc">Motor, línea de ejes y hélice</span></span><span className="ix-go">Planos <i aria-hidden="true">→</i></span></li>
              </ol>
            </article>

            <article className="step" data-step="2" data-side="left">
              <span className="chip chip-o">Sistemas</span>
              <h2>El sistema eléctrico, <span className="o">relevado&nbsp;completo.</span></h2>
              <span className="h-rule" aria-hidden="true"></span>
              <p>Generación, tableros, circuitos y consumidores, con sus planos unifilares. El resto de los sistemas se suma cuando el armador lo necesite.</p>
              {/* Estado del relevamiento: el eléctrico viene incluido; los demás se suman a pedido */}
              <ul className="sistemas">
                <li className="ok"><span className="si-name">Eléctrico</span><i aria-hidden="true"></i><span className="si-st">Relevado</span></li>
                <li><span className="si-name">Propulsión y combustible</span><i aria-hidden="true"></i><span className="si-st">Por relevar</span></li>
                <li><span className="si-name">Hidráulico · guinches y pórtico</span><i aria-hidden="true"></i><span className="si-st">Por relevar</span></li>
                <li><span className="si-name">Achique y lastre</span><i aria-hidden="true"></i><span className="si-st">Por relevar</span></li>
                <li><span className="si-name">Refrigeración de bodega</span><i aria-hidden="true"></i><span className="si-st">Por relevar</span></li>
              </ul>
              <a className="btn btn-outline btn-s" href="#contacto">Consultar por otro sistema <span aria-hidden="true" className="o">→</span></a>
            </article>

            <article className="step" data-step="3" data-side="right">
              <span className="chip chip-o">Componente</span>
              <h2>Cada componente, <span className="o">con&nbsp;su&nbsp;historia.</span></h2>
              <span className="h-rule" aria-hidden="true"></span>
              <p>Lo que pasa a bordo y lo que se hace en tierra queda en el mismo lugar.</p>
              <div className="comp-id">
                <span className="comp-tag">TP-01</span><span className="comp-name">Tablero principal</span><span className="comp-loc">Sala de máquinas</span><span className="comp-ej">Ejemplo</span>
              </div>
              <ol className="linea">
                <li>
                  <span className="ln-when">02/09 <span className="lugar">En tierra</span></span>
                  <span className="ln-title">Relevamiento eléctrico</span>
                  <span className="ln-txt">Alta del componente, con su plano unifilar.</span>
                </li>
                <li className="is-falla">
                  <span className="ln-when">12/11 · 03:41 <span className="lugar lugar-b">A bordo</span></span>
                  <span className="ln-title">Falla abierta</span>
                  <span className="ln-txt">El jefe de máquinas se la dicta al asistente: disparo intermitente del interruptor de la bomba de achique de proa.</span>
                </li>
                <li>
                  <span className="ln-when">14/11 · 09:12 <span className="lugar">En tierra</span></span>
                  <span className="ln-title">Revisión técnica</span>
                  <span className="ln-txt">El técnico revisa el unifilar y deja indicado el arreglo.</span>
                </li>
                <li className="is-next">
                  <span className="ln-when">Al llegar a puerto</span>
                  <span className="ln-title">Reparación planificada</span>
                  <span className="ln-txt">Con el material y el plano listos antes de amarrar.</span>
                </li>
              </ol>
            </article>

            <article className="step hero cierre" data-step="4" data-side="left">
              <div className="hero-head">
                <div className="hero-id">
                  <span className="chip chip-o">En puerto</span>
                  <h2 className="cierre-title">A bordo y en tierra,<br /><span className="o">la&nbsp;misma&nbsp;información.</span></h2>
                  <span className="cierre-rule" aria-hidden="true"></span>
                </div>
                <div className="hero-intro">
                  <p>La tripulación registra, el jefe de mantenimiento planifica y el soporte técnico asiste a distancia. Cada cambio queda firmado: quién, qué y cuándo.</p>
                  <div className="ctas">
                    <a className="btn btn-outline" href="#ingresar">Ingresar <span aria-hidden="true" className="o">→</span></a>
                  </div>
                </div>
              </div>
              <div className="hero-body">
                {/* Lugar del barco: lo dibuja el canvas */}
                <div className="hero-ship" aria-hidden="true"></div>
                <div className="hero-side">
                  {/* Cajetín de la lámina, como en un plano, con el pedido de demostración */}
                  <div className="cajetin">
                    <dl>
                      <div className="cj-full"><dt>Proyecto</dt><dd>ATEN · Asistente Técnico Naval</dd></div>
                      <div className="cj-full"><dt>Empresa</dt><dd>Tecvol · Ingeniería electromecánica</dd></div>
                      <div><dt>Lugar</dt><dd>Mar del Plata</dd></div>
                      <div><dt>Lámina</dt><dd>5 de 5 · Prototipo</dd></div>
                    </dl>
                    <a className="cj-cta" href="#contacto">Solicitar una demostración <span aria-hidden="true">→</span></a>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </section>
      </main>

      <footer className="foot" id="contacto">
        <div className="foot-cols">
          <div className="foot-id">
            <span className="foot-marca">ATEN</span>
            <span className="foot-sub">Asistente Técnico Naval</span>
            <span className="foot-rule" aria-hidden="true"></span>
          </div>
          <nav aria-label="El recorrido">
            <p className="foot-h">El recorrido</p>
            <ul>
              <li><a href="#despiece" data-ir="1">Estructura</a></li>
              <li><a href="#despiece" data-ir="2">Sistemas</a></li>
              <li><a href="#despiece" data-ir="3">Componente</a></li>
              <li><a href="#despiece" data-ir="4">En puerto</a></li>
            </ul>
          </nav>
          <div>
            <p className="foot-h">Tecvol</p>
            <ul>
              <li>Ingeniería electromecánica</li>
              <li>Mar del Plata, Argentina</li>
              <li><a href="https://tecvol.com.ar" target="_blank" rel="noopener">tecvol.com.ar</a></li>
            </ul>
          </div>
          <nav aria-label="Acceso">
            <p className="foot-h">Acceso</p>
            <ul>
              <li><a href="#ingresar">Ingresar</a></li>
              <li><a href="#contacto">Solicitar una demostración</a></li>
            </ul>
          </nav>
        </div>
        <div className="foot-base"><span>Tecvol · Ingeniería electromecánica</span><span>Prototipo · Datos de ejemplo</span></div>
      </footer>

      <Despiece />
    </>
  );
}
