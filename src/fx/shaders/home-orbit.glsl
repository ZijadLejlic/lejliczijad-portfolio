// P1.FX.22. Each texel keeps its identity across five Home anchors (centre, size in CSS px).
// uWeights follows scroll, uSymbols blends disclosures, uNodes follows the process markers.
// uOrbit releases the page to the original simulation during a route transition.
uniform float uOrbit;
uniform float uOrbitTime;
uniform vec2 uOrbitSize;
uniform vec3 uOrbitMouse;
uniform vec4 uFrames[5];
uniform float uWeights[5];
uniform vec2 uNodes[5];
uniform float uProgress;
uniform float uSymbols[6];
uniform float uProject;

const float TURN = 6.2831853;
vec2 serviceShape(float f, float strand, float layer, vec2 circle) {
  // Three rotating planes, a globe, a play button, a waveform, a lens and a spark.
  float yaw = 0.28*sin(uOrbitTime*0.6);
  vec2 diamond = abs(fract(f+vec2(0.0,0.25))*4.0-2.0)-1.0;
  vec2 planes = mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*diamond;
  planes.y = planes.y*0.5+layer*0.4;
  vec2 globe = vec2(circle.x*cos(strand*0.45+uOrbitTime*0.48),circle.y);
  float lat = strand*0.26;
  if(layer==0.0) globe=vec2(circle.x*sqrt(1.0-lat*lat),lat);
  vec2 play = f<0.33 ? mix(vec2(-0.47,-0.72),vec2(-0.47,0.72),f/0.33)
    : vec2(0.85-1.32*abs(2.0*(f-0.33)/0.67-1.0),0.72-1.44*(f-0.33)/0.67);
  if(strand<0.0) play=circle*1.08;
  vec2 wave=vec2(2.0*f-1.0, strand*0.18+0.25*sin(f*TURN*1.5+uOrbitTime*1.5+strand*0.5)*sin(f*TURN*0.5));
  vec2 lens=strand<-1.0?vec2(0.28+f*0.67):circle*0.69-0.21;
  vec2 spark=circle*(0.76+0.3*cos(4.0*f*TURN))*(layer==0.0?0.45:1.0);
  return planes*uSymbols[0]+globe*uSymbols[1]+play*uSymbols[2]+wave*uSymbols[3]+lens*uSymbols[4]+spark*uSymbols[5];
}

void applyOrbit(vec3 seed, float life, float pixelRatio, float quiet, inout float accent, inout float alpha) {
  float strand=floor(seed.y*7.0)-3.0;
  float phase=fract(seed.x+uOrbitTime*(0.037+strand*0.001));
  float theta=phase*TURN;
  vec2 circle=vec2(cos(theta),sin(theta));
  // Keep scatter independent of phase so that no gaps revolve with the strands.
  float scatter=fract(dot(seed.yz,vec2(19.73,37.17)));
  vec2 dust=(fract(seed.yz*31.0)-0.5)*mix(0.021,0.25,pow(scatter,4.0));
  float wave=sin(2.0*theta+0.51*uOrbitTime+0.45*strand);
  vec2 ring=circle*(1.0+0.048*strand+0.07*wave)+dust;
  vec4 head=uFrames[0];
  vec2 center=head.xy-vec2(0.0,0.054*head.w);
  vec2 ellipse=vec2(ring.x,ring.y*0.54+wave*0.065);
  vec2 hero=center+mat2(0.95,-0.31,0.31,0.95)*ellipse*head.w*0.84;
  float turn=-0.39+0.8*sin(uProject*1.8);
  vec4 work=uFrames[1];
  vec2 project=work.xy+mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*(ring*work.zw*0.62);
  vec4 endBox=uFrames[4];
  vec2 end=endBox.xy+ring*vec2(min(0.52*endBox.z,0.93*endBox.w),0.54*endBox.w);
  vec2 pos=hero*uWeights[0]+project*uWeights[1]+end*uWeights[4];
  float power=uWeights[0]*(1.0-quiet)+uWeights[1]*0.65+uWeights[4]*0.64;
  if(uWeights[2]>0.0) {
    vec4 box=uFrames[2];
    vec2 shape=serviceShape(phase,strand,floor(seed.z*3.0)-1.0,circle);
    pos+=(box.xy+(shape+dust)*box.w*0.42)*uWeights[2];
    power+=uWeights[2]*0.2;
  }
  if(uWeights[3]>0.0) {
    float stepPos=4.0*phase;
    int i=min(3,int(stepPos));
    float u=fract(stepPos);
    vec2 path=mix(uNodes[i],uNodes[i+1],vec2(smoothstep(0.0,1.0,u),u));
    pos+=(path+dust*95.0+vec2(strand*sin(theta*3.0+uOrbitTime),0.0))*uWeights[3];
    power+=uWeights[3]*(0.013+0.046*(1.0-smoothstep(uProgress,uProgress+0.12,stepPos)));
  }
  vec2 offset=pos-uOrbitMouse.xy;
  float push=uOrbitMouse.z*exp(-dot(offset,offset)/11200.0)*(1.0-uWeights[3]);
  pos+=push*(offset+vec2(offset.y,-offset.x))*0.64;
  // Keep the screen silhouette clear even when the 3D depth shell opens during dissolve.
  vec2 face=(pos-center)/max(head.w,1.0);
  float mask=smoothstep(0.92,1.15,length(face/vec2(0.336,0.46)));
  power*=mix(1.0,mask*(1.0-smoothstep(0.52,0.66,face.y)),smoothstep(0.1,0.72,uWeights[0]));
  vec2 ndc=(2.0*pos/uOrbitSize-1.0)*vec2(1.0,-1.0);
  gl_Position=mix(gl_Position,vec4(ndc*gl_Position.w,0.0,gl_Position.w),uOrbit);
  gl_PointSize=mix(gl_PointSize,pixelRatio*(1.3+0.65*seed.z),uOrbit);
  accent=mix(accent,float(strand<-1.0),uOrbit);
  alpha=mix(alpha,life*power*(0.38+0.56*wave*wave)*(1.0+push),uOrbit);
}
