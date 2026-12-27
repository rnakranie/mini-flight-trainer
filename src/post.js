// One lightweight finishing chain: soft bloom and sun shafts at quarter size, then a single full-size pass
// for ambient occlusion, motion blur and colour grading. Skipped completely in Fast graphics.
import * as THREE from 'three';
export function makePost(renderer) {
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const cam = new THREE.Camera(), sc = new THREE.Scene(), mesh = new THREE.Mesh(tri); mesh.frustumCulled = false; sc.add(mesh);
  const depth = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType), opt = { type: THREE.HalfFloatType, depthBuffer: false };
  const main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: depth }), a = new THREE.WebGLRenderTarget(4, 4, opt), b = new THREE.WebGLRenderTarget(4, 4, opt);
  const vs = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
  const mk = (u, f) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(u).map(([k, x]) => [k, { value: x }])), vertexShader: vs, fragmentShader: 'varying vec2 v;' + f, depthTest: false, depthWrite: false });
  const bright = mk({ tC: main.texture, tD: depth, px: new THREE.Vector2() }, `uniform sampler2D tC,tD;uniform vec2 px;void main(){vec3 c=vec3(0.);float s=0.;for(int i=0;i<4;i++){vec2 o=(vec2(i&1,i>>1)-.5)*px*2.;c+=min(texture2D(tC,v+o).rgb,vec3(12.));s+=step(.99999,texture2D(tD,v+o).r);}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.9,2.2,l),s*.25*min(l,3.));}`);
  const rays = mk({ t: a.texture, sun: new THREE.Vector3(), px: new THREE.Vector2(), asp: 1 }, `uniform sampler2D t;uniform vec3 sun;uniform vec2 px;uniform float asp;void main(){vec3 c=vec3(0.);for(int i=0;i<14;i++){float f=float(i)+.5,a=f*2.4,r=sqrt(f/14.)*9.;c+=texture2D(t,v+vec2(cos(a),sin(a))*r*px).rgb;}c/=14.;float g=0.;if(sun.z>0.){vec2 d=(sun.xy-v)/22.*.9;vec2 p=v+d*fract(sin(dot(v,vec2(12.98,78.23)))*43758.5);float w=1.;for(int i=0;i<22;i++){g+=texture2D(t,clamp(p,0.,1.)).a*w;w*=.95;p+=d;}vec2 q=(v-sun.xy)*vec2(asp,1.);g*=sun.z*exp(-dot(q,q)*2.6)/22.;}gl_FragColor=vec4(c,g);}`);
  const fin = mk({ tC: main.texture, tD: depth, tB: b.texture, iP: new THREE.Matrix4(), iVP: new THREE.Matrix4(), pVP: new THREE.Matrix4(), P: new THREE.Matrix4(), sunC: new THREE.Color(), blur: 0, near: 0, night: 0, asp: 1 }, `uniform sampler2D tC,tD,tB;uniform mat4 iP,iVP,pVP,P;uniform vec3 sunC;uniform float blur,near,night,asp;
    vec3 vp(vec2 u){vec4 p=iP*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.);return p.xyz/p.w;}
    void main(){float z=texture2D(tD,v).r;vec3 c=texture2D(tC,v).rgb;vec3 p=vp(v);float ds=-p.z,n=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
      if(blur>0.&&ds>near){vec4 w=iVP*vec4(vec3(v,z)*2.-1.,1.);vec4 q=pVP*vec4(w.xyz/w.w,1.);vec2 d=(v-(q.xy/q.w*.5+.5))*blur;float l=length(d);d*=min(1.,.022/max(l,1e-5));if(l>.0006){for(int i=1;i<7;i++)c+=texture2D(tC,clamp(v+d*((float(i)+n-.5)/6.-.5),.001,.999)).rgb;c/=7.;}}
      if(z<.99999&&ds<140.){vec3 N=normalize(cross(dFdx(p),dFdy(p)));float o=0.,R=clamp(1.3*P[1][1]*.5/ds,.0015,.09);for(int i=0;i<9;i++){float f=(float(i)+.6)/9.,a=(float(i)+n)*2.4;vec3 s=vp(v+vec2(cos(a)/asp,sin(a))*R*f)-p;float d2=dot(s,s);o+=max(0.,dot(N,s)-.03-ds*.0012)/(d2+.12)*step(d2,5.);}c*=1.-min(o/9.*1.15,.6)*smoothstep(140.,50.,ds);}
      vec4 b=texture2D(tB,v);c+=b.rgb*.32+sunC*b.a*.55;gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      vec3 g=gl_FragColor.rgb;float l=dot(g,vec3(.2126,.7152,.0722));g=mix(vec3(l),g,1.12);g+=mix(vec3(-.004,.001,.008),vec3(.012,.004,-.01),smoothstep(.02,.5,l))*(1.-.5*night);g=max(g,0.);g=mix(g,g*g*(3.-2.*g)*1.04,.22);vec2 q=v-.5;g*=1.-dot(q,q)*.42;g+=(n-.5)*.006;gl_FragColor.rgb=g;
      #include <colorspace_fragment>
    }`);
  fin.toneMapped = true; const VP = new THREE.Matrix4(), s = new THREE.Vector3(), sz = new THREE.Vector2(); let first = true;
  const pass = (m, t) => { mesh.material = m; renderer.setRenderTarget(t); renderer.render(sc, cam); };
  return {
    render(scene, view, { sunDir, sunCol, night, blur, near, dt }) {
      renderer.getDrawingBufferSize(sz); if (main.width !== sz.x || main.height !== sz.y) { main.setSize(sz.x, sz.y); const w = Math.max(1, sz.x >> 2), h = Math.max(1, sz.y >> 2); a.setSize(w, h); b.setSize(w, h); bright.uniforms.px.value.set(1 / sz.x, 1 / sz.y); rays.uniforms.px.value.set(1 / w, 1 / h); }
      renderer.setRenderTarget(main); renderer.render(scene, view); VP.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse); const F = fin.uniforms; if (first) { F.pVP.value.copy(VP); first = false; }
      s.copy(sunDir).multiplyScalar(4000).add(view.position); const beh = s.clone().applyMatrix4(view.matrixWorldInverse).z > 0; s.applyMatrix4(VP); const edge = Math.max(Math.abs(s.x), Math.abs(s.y)); rays.uniforms.sun.value.set(s.x * .5 + .5, s.y * .5 + .5, beh ? 0 : Math.max(0, 1.6 - edge) / 1.6 * (1 - night)); rays.uniforms.asp.value = F.asp.value = sz.x / sz.y;
      pass(bright, a); pass(rays, b); F.iP.value.copy(view.projectionMatrixInverse); F.P.value.copy(view.projectionMatrix); F.iVP.value.copy(VP).invert(); F.blur.value = blur * Math.min(1.5, .0167 / Math.max(dt, .004)); F.near.value = near; F.night.value = night; F.sunC.value.copy(sunCol); pass(fin, null); F.pVP.value.copy(VP);
    },
  };
}
