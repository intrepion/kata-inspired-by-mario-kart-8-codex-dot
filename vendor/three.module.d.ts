// Compile-only contract for Rallylight's exact vendored Three.js 0.187.0 runtime.
export class Vector3 { constructor(x?:number,y?:number,z?:number); x:number;y:number;z:number;set(x:number,y:number,z:number):this;setScalar(value:number):this;copy(other:Vector3):this;normalize():this;clone():Vector3;addScaledVector(other:Vector3,scale:number):this;add(other:Vector3):this;negate():this;lerp(other:Vector3,alpha:number):this;setY(y:number):this;sub(other:Vector3):this;dot(other:Vector3):number;lengthSq():number;distanceTo(other:Vector3):number; }
declare class Euler {x:number;y:number;z:number;set(x:number,y:number,z:number):this}
export class Object3D {name:string;children:Object3D[];position:Vector3;rotation:Euler;scale:Vector3;visible:boolean;castShadow:boolean;receiveShadow:boolean;readonly isMesh?:boolean;add(...objects:Object3D[]):this;remove(...objects:Object3D[]):this;traverse(callback:(value:Object3D)=>void):void; }
export class Group extends Object3D {}
export class Color { constructor(value:string|number);set(color:string|number):this }
export class Fog {constructor(color:string,near:number,far:number);color:Color}
export class Scene extends Object3D {background:Color|null;fog:Fog|null;}
export class PerspectiveCamera extends Object3D {constructor(fov:number,aspect:number,near:number,far:number);aspect:number;lookAt(target:Vector3):void;lookAt(x:number,y:number,z:number):void;updateProjectionMatrix():void;}
export class HemisphereLight extends Object3D {constructor(sky:string,ground:string,intensity:number);}
export class DirectionalLight extends Object3D {constructor(color:string,intensity:number);}
export interface MaterialOptions {color?:string;roughness?:number;metalness?:number;transparent?:boolean;opacity?:number;side?:number;depthWrite?:boolean;emissive?:string;emissiveIntensity?:number;}
export class MeshStandardMaterial {color:Color;constructor(options:MaterialOptions); readonly isMaterial:true;emissiveIntensity:number;side:number;dispose():void;}
export class BufferGeometry {readonly isBufferGeometry:true;setAttribute(name:string,value:Float32BufferAttribute):this;setIndex(values:number[]):this;computeVertexNormals():void;dispose():void}
export class Mesh<M extends MeshStandardMaterial> extends Object3D {constructor(geometry:BufferGeometry,material:M);material:M;geometry:BufferGeometry}
export class BoxGeometry extends BufferGeometry {constructor(width:number,height:number,depth:number)}
export class PlaneGeometry extends BufferGeometry {constructor(width:number,height:number)}
export class CylinderGeometry extends BufferGeometry {constructor(top:number,bottom:number,height:number,radial:number,vertical?:number,open?:boolean)}
export class ConeGeometry extends BufferGeometry {constructor(radius:number,height:number,segments:number)}
export class SphereGeometry extends BufferGeometry {constructor(radius:number,width:number,height:number,phiStart?:number,phiLength?:number,thetaStart?:number,thetaLength?:number)}
export class TorusGeometry extends BufferGeometry {constructor(radius:number,tube:number,radial:number,tubular:number)}
export class WebGLRenderer {constructor(options:{canvas:HTMLCanvasElement;antialias:boolean;powerPreference:WebGLPowerPreference});shadowMap:{enabled:boolean;type:number};outputColorSpace:string;toneMapping:number;toneMappingExposure:number;setPixelRatio(ratio:number):void;setSize(width:number,height:number,updateStyle?:boolean):void;render(scene:Scene,camera:PerspectiveCamera):void; }
export const DoubleSide:number;
export const SRGBColorSpace:string;
export class Float32BufferAttribute {constructor(values:number[],itemSize:number)}
export class CatmullRomCurve3 {constructor(points:Vector3[],closed:boolean,curveType:'centripetal');getPointAt(t:number):Vector3;getTangentAt(t:number):Vector3;getLength():number}
export class DodecahedronGeometry extends BufferGeometry {constructor(radius:number,detail:number)}
export class IcosahedronGeometry extends BufferGeometry {constructor(radius:number,detail:number)}
