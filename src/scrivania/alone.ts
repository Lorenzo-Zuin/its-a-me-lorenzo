/**
 * La luce attorno agli oggetti che si aprono. Le loro sagome finiscono in un'immagine piccola, che si sfuma e si stende sul piano e
 * sul muro prima di disegnare gli oggetti: così il bordo di ogni oggetto resta netto e chi gli sta davanti non si colora.
 * Se niente è acceso non costa nulla.
 */
import { RenderTarget, Triangle } from 'ogl';
import colori from '@/marchio/colori.json';
import * as glsl from './ombreggiatori';
import { video } from './insegna';
import { Mesh, type Palco, type Program } from './palco';

/** Pixel della pagina per ogni punto dell'immagine piccola; campioni per punto, senza i quali l'alone ondeggia lungo i bordi. */
const PASSO = 2.6, CAMPIONI = 4;

export class Alone {
  private g2: WebGL2RenderingContext; private levigato: WebGLFramebuffer; private punti: WebGLRenderbuffer; private misura = '';
  private campo: RenderTarget; private altro: RenderTarget; private sagoma: Program; private sfuma: Program; private velo: Mesh; private luce: Mesh;

  constructor(private palco: Palco) {
    const { gl } = palco, g = (this.g2 = gl as unknown as WebGL2RenderingContext), misura = { width: 4, height: 4, depth: false, internalFormat: g.RGBA8 }, pieno = new Triangle(gl);
    this.campo = new RenderTarget(gl, misura); this.altro = new RenderTarget(gl, misura); this.levigato = g.createFramebuffer()!; this.punti = g.createRenderbuffer()!;
    // Dove due oggetti si sovrappongono vale il più acceso.
    this.sagoma = palco.programma(glsl.sagoma, { uQuanto: { value: 0 } }, { vertex: glsl.verticeSagoma, prova: false, trasparente: true });
    this.sagoma.setBlendFunc(gl.ONE, gl.ONE); this.sagoma.setBlendEquation(g.MAX, g.MAX);
    this.sfuma = palco.programma(glsl.sfuma, { uImmagine: { value: null }, uPasso: { value: [0, 0] } }, { vertex: glsl.verticePieno, prova: false, scrivi: false });
    const lume = palco.programma(glsl.lume, { uImmagine: { value: this.campo.texture }, uTinta: { value: video(colori.accento) } }, { vertex: glsl.verticePieno, prova: false, trasparente: true });
    lume.transparent = false; // sfuma, ma va disegnato fra il piano e gli oggetti, non dopo
    this.velo = new Mesh(gl, { geometry: pieno, program: this.sfuma, frustumCulled: false });
    this.luce = new Mesh(gl, { geometry: pieno, program: lume, frustumCulled: false, renderOrder: -1 }); this.luce.setParent(palco.scena); this.luce.visible = false;
  }

  /** `gruppi`: i pezzi di ogni oggetto e quanto è acceso. `l` e `a`: la tela, in pixel della pagina. */
  disegna(gruppi: { pezzi: Mesh[]; quanto: number }[], l: number, a: number) {
    const accesi = gruppi.filter((g) => g.quanto > 0.004); this.luce.visible = accesi.length > 0; if (!accesi.length) return;
    const { palco: { renderer, camera, scena }, g2: g, levigato, campo, altro, sagoma, sfuma } = this, w = Math.ceil(l / PASSO), h = Math.ceil(a / PASSO);
    scena.updateMatrixWorld(); renderer.bindFramebuffer({ target: g.FRAMEBUFFER, buffer: levigato } as never);
    if (this.misura !== `${w} ${h}`) {
      this.misura = `${w} ${h}`; campo.setSize(w, h); altro.setSize(w, h); g.bindRenderbuffer(g.RENDERBUFFER, this.punti); g.renderbufferStorageMultisample(g.RENDERBUFFER, CAMPIONI, g.RGBA8, w, h);
      renderer.bindFramebuffer({ target: g.FRAMEBUFFER, buffer: levigato } as never); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, this.punti);
    }
    const su = (t: RenderTarget) => { renderer.bindFramebuffer(t as never); renderer.setViewport(t.width, t.height); };
    renderer.setViewport(w, h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.clearColor(...video(colori.notte), 1);
    for (const { pezzi, quanto } of accesi) for (const m of pezzi) {
      if (!m.visible) continue; const suo = m.program; m.program = sagoma; sagoma.uniforms.uQuanto!.value = quanto; m.draw({ camera }); m.program = suo;
    }
    g.bindFramebuffer(g.READ_FRAMEBUFFER, levigato); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, (campo as unknown as { buffer: WebGLFramebuffer }).buffer); g.blitFramebuffer(0, 0, w, h, 0, 0, w, h, g.COLOR_BUFFER_BIT, g.NEAREST);
    for (const [da, verso, passo] of [[campo, altro, [1 / w, 0]], [altro, campo, [0, 1 / h]]] as const) { su(verso); sfuma.uniforms.uImmagine!.value = da.texture; sfuma.uniforms.uPasso!.value = passo; this.velo.draw(); }
    renderer.bindFramebuffer();
  }
}
