import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from "maplibre-gl";
import day from "../assets/earth/dia.webp";
import lightDay from "../assets/earth/dia-leve.webp";
import dark from "../assets/earth/noite.webp";
import lightDark from "../assets/earth/noite-leve.webp";
import { sunAt } from "./night";
import { Projector } from "./projector";

/** Como a Terra fica embaixo do que está por cima: normal, apagada para a chuva, para a foto das nuvens, para o mar ou para luzes. */
export type Tone = "plain" | "rain" | "clouds" | "sea" | "lights";
const TONES: Tone[] = ["plain", "rain", "clouds", "sea", "lights"];

/** Entre estes zooms a foto grande dá lugar às fotos da NASA em blocos e, depois, ao mapa de ruas. */
const FADE = [3.1, 4.3] as const;
const NIGHT_FADE = [4.8, 6.8] as const;
const OVER = NIGHT_FADE[1];

const VERTEX = `#version 300 es
uniform vec3 uRays[3]; out vec3 vRay;
void main() {
  vRay = uRays[gl_VertexID];
  gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vRay; out vec4 o;
uniform vec3 uEye, uSun; uniform vec2 uLook; uniform sampler2D uDay, uDark;
uniform float uNight, uCity, uDpr, uFade, uShade; uniform int uTone; uniform bool uGlobe, uAir;
const float PI = 3.14159265;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 stars(vec2 p) {
  vec3 c = vec3(0.);
  for (int k = 0; k < 2; k++) {
    float s = k == 0 ? 74. : 31.; vec2 q = (p + vec2(uLook.x, -uLook.y) * 46. * (k == 0 ? 1. : .5)) / s, id = floor(q), f = fract(q) - .5;
    float h = hash(id + float(k) * 17.); vec2 off = (vec2(hash(id + 3.1), hash(id + 7.7)) - .5) * .8;
    float d = length(f - off) * s, on = step(k == 0 ? .52 : .7, h);
    c += on * mix(vec3(.72, .82, 1.), vec3(1., .9, .78), hash(id + 9.)) * smoothstep(k == 0 ? 1.25 : .8, 0., d) * (.25 + .75 * hash(id + 5.));
  }
  return c;
}
void main() {
  vec3 d = normalize(vRay), n; float r = 0., z = 1., lat, lon;
  if (uGlobe) {
    float b = dot(uEye, d); vec3 nearest = uEye - b * d; r = length(nearest);
    float deep = sqrt(max(1. - r * r, 0.));
    n = normalize(uEye - (b + deep) * d); z = max(dot(n, -d), 0.);
    lat = asin(clamp(n.y, -1., 1.)); lon = atan(n.x, n.z);
  } else {
    float t = d.z < 0. ? -uEye.z / d.z : -1.; vec2 p = uEye.xy + d.xy * t;
    r = t < 0. || p.y < 0. || p.y > 1. ? 2. : 0.;
    lon = (p.x - .5) * 2. * PI; lat = atan(sinh(PI * (1. - 2. * p.y)));
    n = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));
  }
  // As derivadas vêm antes de qualquer desvio: depois dele, não valem.
  vec2 uv = vec2(lon / (2. * PI) + .5, .5 - lat / PI);
  vec2 dx = dFdx(uv), dy = dFdy(uv); dx.x -= round(dx.x); dy.x -= round(dy.x);
  float edge = uGlobe ? 1. - smoothstep(1. - fwidth(r), 1. + fwidth(r), r) : 1. - step(1., r);
  float sun = dot(n, uSun);
  float rim = uGlobe ? pow(1. - z, 3.2) * .72 * mix(1., smoothstep(-.3, .35, sun), uNight) : 0.;
  // Segunda passada, por cima das nuvens e do mar: só o ar em volta da Terra.
  if (uAir) { o = vec4(.30, .58, 1., 1.) * rim * edge; return; }

  vec3 day = pow(textureGrad(uDay, uv, dx, dy).rgb, vec3(.82)) * 1.22;
  vec3 raw = textureGrad(uDark, uv, dx, dy).rgb;
  float lamp = smoothstep(.16, .75, raw.r) * uCity;
  vec3 night = day * vec3(.12, .17, .27) + vec3(.004, .010, .026) + lamp * vec3(1., .74, .38) * 1.35 + raw * vec3(.25, .2, .12) * uCity;
  float k = mix(1., smoothstep(-.14, .22, sun), uNight);
  vec3 lit = day * mix(1., .52 + .6 * smoothstep(-.05, .8, sun), uNight);
  float sea = smoothstep(.02, .16, day.b - day.r);
  lit += sea * vec3(.75, .85, 1.) * pow(max(dot(reflect(-uSun, n), -d), 0.), 90.) * .16 * uNight;
  vec3 c = mix(night, lit, k);
  c += vec3(.95, .42, .16) * exp(-pow((sun - .02) / .085, 2.)) * .10 * uNight;
  vec3 dull = mix(vec3(dot(day, vec3(.3, .5, .2))), day, .55);
  if (uTone == 1) c = dull * .62 + vec3(.004, .012, .028);
  if (uTone == 2) c *= .8;
  if (uTone == 3) c = dull * .42;
  if (uTone == 4) c = dull * .52 + vec3(.004, .012, .030) + lamp * vec3(1., .74, .38) * .35 * (1. - k);
  c = mix(c, vec3(.30, .58, 1.), rim);
  if (uGlobe) c += vec3(.05, .10, .2) * pow(1. - z, 2.) * .5;

  // De perto, só a sombra da noite e as luzes ficam por cima do mapa.
  float shade = (uTone == 0 ? (1. - k) * .74 : uTone == 2 ? 0. : .5) * uShade;
  vec4 near = vec4(vec3(.004, .012, .035) * shade + lamp * vec3(1., .74, .38) * .8 * (1. - k) * uShade * (uTone == 0 ? 1. : 0.), shade);
  vec4 earth = mix(vec4(min(c, 1.), 1.), near, uFade);

  float gap = max(r - 1., 0.);
  vec2 px = (gl_FragCoord.xy) / uDpr;
  vec3 limb = normalize(uEye - dot(uEye, d) * d);
  float glow = uGlobe ? mix(1., smoothstep(-.45, .6, dot(limb, uSun)), uNight) : 0.;
  vec3 space = vec3(.010, .016, .032) + vec3(.012, .022, .05) * exp(-gap * 1.6) + stars(px) * smoothstep(0., .12, gap);
  space += vec3(.22, .52, 1.) * (exp(-gap * 26.) * .85 + exp(-gap * 7.) * .22) * (.10 + .90 * glow);
  o = mix(vec4(space + (hash(gl_FragCoord.xy) - .5) / 255., 1.), earth, edge);
}`;

const UNIFORMS = ["uRays", "uEye", "uSun", "uLook", "uDay", "uDark", "uNight", "uCity", "uDpr", "uFade", "uShade", "uTone", "uGlobe", "uAir"] as const;
type Uniforms = Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

const between = (value: number, [from, to]: readonly [number, number]) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const sunDirection = (at: number): [number, number, number] => {
  const { declination, noon } = sunAt(at);
  return [Math.cos(declination) * Math.sin(noon), Math.sin(declination), Math.cos(declination) * Math.cos(noon)];
};

/** Em aparelhos com pouca memória, a foto grande entra pela metade. */
const LARGEST = ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 2 ? 2048 : 4096;

/** A Terra vista do espaço: fotos da NASA, com o dia e a noite de agora, desenhadas dentro do mapa. */
export class Earth {
  readonly projector = new Projector();
  readonly ground: CustomLayerInterface;
  readonly air: CustomLayerInterface;
  tone: Tone = "plain";
  night = true;
  cities = true;
  /** Quanto o relógio foi adiantado, em milissegundos. */
  shift = 0;
  private map?: MapLibreMap;
  private program?: WebGLProgram;
  private uniforms?: Uniforms;
  private textures: WebGLTexture[] = [];
  private empty: WebGLVertexArrayObject | null = null;

  constructor() {
    this.ground = {
      id: "earth",
      type: "custom",
      onAdd: (map, gl) => this.start(map, gl as WebGL2RenderingContext),
      onRemove: (_, gl) => this.stop(gl as WebGL2RenderingContext),
      render: (gl, input) => this.draw(gl as WebGL2RenderingContext, input, false)
    };
    this.air = {
      id: "air",
      type: "custom",
      render: (gl, input) => {
        if (this.tone === "clouds" || this.tone === "sea") this.draw(gl as WebGL2RenderingContext, input, true);
      }
    };
  }

  private start(map: MapLibreMap, gl: WebGL2RenderingContext): void {
    this.map = map;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      // O mapa desenhado continua por baixo.
      if (!gl.isContextLost()) console.warn("Globo:", gl.getProgramInfoLog(program));
      return;
    }
    this.program = program;
    this.uniforms = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) as Uniforms;
    this.empty = gl.createVertexArray();
    // Primeiro a versão leve, que abre na hora; a nítida entra no lugar dela.
    this.textures = [[lightDay, day], [lightDark, dark]].map(([light, sharp]) => {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([4, 10, 26, 255]));
      void this.load(gl, texture, light!).then(() => this.load(gl, texture, sharp!)).catch((error: unknown) => console.warn("Foto da Terra:", error));
      return texture;
    });
  }

  private async load(gl: WebGL2RenderingContext, texture: WebGLTexture, address: string): Promise<void> {
    const response = await fetch(address);
    if (!response.ok) throw new Error(`resposta ${response.status}`);
    const blob = await response.blob();
    const small = LARGEST < 4096 || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096;
    const image = await createImageBitmap(blob, small ? { resizeWidth: 2048, resizeHeight: 1024 } : undefined);
    if (!gl.isTexture(texture)) return image.close();
    // O MapLibre guarda o que deixou ligado: tudo volta como estava.
    const before = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
    const [flipped, multiplied] = [gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL) as boolean, gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL) as boolean];
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const sharper = gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharper) gl.texParameterf(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipped);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, multiplied);
    gl.bindTexture(gl.TEXTURE_2D, before);
    image.close();
    this.map?.triggerRepaint();
  }

  private stop(gl: WebGL2RenderingContext): void {
    this.textures.forEach((texture) => gl.deleteTexture(texture));
    if (this.program) gl.deleteProgram(this.program);
    gl.deleteVertexArray(this.empty);
    this.textures = [];
    this.program = undefined;
  }

  private draw(gl: WebGL2RenderingContext, { defaultProjectionData: view }: CustomRenderMethodInput, air: boolean): void {
    const { map, program, uniforms: at, projector } = this;
    if (!map) return;
    const { clientWidth, clientHeight } = map.getContainer();
    const { lng, lat } = map.getCenter();
    const globe = view.projectionTransition > 0.5;
    if (!air && !projector.update(globe ? view.mainMatrix : view.projectionTransition > 0 ? view.fallbackMatrix : view.mainMatrix, globe, clientWidth, clientHeight, lng)) return;
    const zoom = map.getZoom();
    if (!program || !at || zoom > OVER) return;

    gl.useProgram(program);
    gl.bindVertexArray(this.empty);
    this.textures.forEach((texture, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    });
    gl.uniform1i(at.uDay, 0);
    gl.uniform1i(at.uDark, 1);
    gl.uniform3fv(at.uRays, projector.rays.flat());
    gl.uniform3fv(at.uEye, projector.eye as unknown as number[]);
    gl.uniform3fv(at.uSun, sunDirection(Date.now() + this.shift));
    gl.uniform2f(at.uLook, (lng * Math.PI) / 180, (lat * Math.PI) / 180);
    gl.uniform1f(at.uNight, this.night ? 1 : 0);
    gl.uniform1f(at.uCity, this.cities ? 1 : 0);
    gl.uniform1f(at.uDpr, map.getPixelRatio());
    gl.uniform1f(at.uFade, between(zoom, FADE));
    gl.uniform1f(at.uShade, this.tone === "plain" && !this.night ? 0 : 1 - between(zoom, NIGHT_FADE));
    gl.uniform1i(at.uTone, TONES.indexOf(this.tone));
    gl.uniform1i(at.uGlobe, Number(projector.globe));
    gl.uniform1i(at.uAir, Number(air));
    gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }
}
