
// 'Coordinates', a webgl framework
// Scott McGann - whitehotrobot@gmail.com
// all rights reserved - ©2026

const ModuleBase = 'https://srmcgann.github.io/Coordinates'

// includes
import * as Hash from "https://srmcgann.github.io/GenHash/hash.js"

const zipScript = document.createElement('script')
await zipScript.setAttribute('src', ModuleBase + '/zip.js')
await document.body.appendChild(zipScript)

const S = Math.sin, C = Math.cos, Rn = Math.random
const InitialTime = (new Date()).getTime()

var audioConsent = false
//new OffscreenCanvas(256, 256); * might be superior
const scratchCanvas = document.createElement('canvas')
const sctx = scratchCanvas.getContext('2d', {
    alpha                   : true,
    antialias               : true,
    imageSmoothingEnabled   : true,
    desynchronized          : true,
    premultipliedAlpha      : false
  }
)

const scratchImage = new Image()

var cacheItem
const cache = {
  objFiles     : [],
  customShapes : [],
  textures     : [],
  geometry     : [],
  texImages    : []
}

const Renderer = async options => {

  var x=0, y=0, z=0
  var width = 1920, height = 1080
  var roll=0, pitch=0, yaw=0, fov=2e3
  var attachToBody = true, margin = 10, exportGPUSpecs = false
  var ambientLight = .2, alpha=false, clearColor = 0x000000
  var cameraMode = 'default', showCrosshair = false
  var crosshairSel = 0, crosshairMap = '', active = true
  var pageX, pageY, mouseX, mouseY, mouseButton
  var context = {
    mode: 'webgl2',
    options: {
      alpha                   : true,
      antialias               : false,
      desynchronized          : true,
      premultipliedAlpha      : false,
      preserveDrawingBuffer   : true,
    }
  }
  
  var alphaQueue      = []
  var particleQueue   = []
  var lineQueue       = []
  var glowQueue       = []
  var pointLights     = []
  var pointLightCols  = []
  var optionalPlugins = []
  var fit             = 'contain'
  var hasFog          = false
  var fog             = 0
  var frameCount      = 0
  var rotationMode    = 0
  var offsetX         = 0
  var offsetY         = 0
  var offsetZ         = 0
  var fogColor        = [0,0,0]
  var dataArray       = {
    data: [],
    items: [],
  }
  
  if(typeof options != 'undefined'){
    Object.keys(options).forEach((key, idx) =>{
      switch(key.toLowerCase()){
        case 'plugins':
          options[key].map(option => {
            switch(option.type.toLowerCase()){
              case 'post processing': 
                if(typeof option.enabled == 'undefined' ||
                   !!option.enabled){
                  var pluginOption = {
                    name: option.type.toLowerCase(),
                    value: option.value.toLowerCase(),
                    enabled: typeof option.enabled == 'undefined' || !!option.enabled,
                    params: option?.params ?
                              option.params.map(v=>v.toLowerCase()) : [],
                  }
                  optionalPlugins.push( pluginOption )
                }
              break
              default:
              break
            }
          })
        break
        case 'width': width = options[key]; break
        case 'height': height = options[key]; break
        case 'alpha': alpha = options[key]; break
        case 'framecount': frameCount = options[key]; break
        case 'x': x = options[key]; break
        case 'y': y = options[key]; break
        case 'z': z = options[key]; break
        case 'offsetx': offsetX = options[key]; break
        case 'offsety': offsetY = options[key]; break
        case 'offsetz': offsetZ = options[key]; break
        case 'roll': roll = options[key]; break
        case 'pitch': pitch = options[key]; break
        case 'yaw': yaw = options[key]; break
        case 'fit': fit = options[key]; break
        case 'fov': fov = options[key]; break
        case 'fog': fog = options[key]; break
        case 'fogcolor': fogColor = options[key]; break
        case 'rotationmode': rotationMode = options[key]; break
        case 'clearcolor': clearColor = options[key]; break
        case 'attachtobody': attachToBody = !!options[key]; break
        case 'exportgpuspecs': exportGPUSpecs = !!options[key]; break
        case 'margin': margin = options[key]; break
        case 'cameramode': cameraMode = options[key]; break
        case 'ambientlight': ambientLight = options[key]; break
        case 'showcrosshair': showCrosshair = !!options[key]; break
        case 'dataarray': dataArray = options[key]; break
        case 'crosshairsel': crosshairSel = options[key]; break
        case 'crosshairmap': crosshairMap = options[key]; break
        case 'context':
          context.mode = options[key].mode
          context.options = options[key]['options']
        break
        default:
        break
      }
    })
  }
  
  const c    = document.createElement('canvas')
  const ctx  = c.getContext(context.mode, context.options)
  c.width    = width
  c.height   = height
  c.tabIndex = 0
  c.style.outline = 'none'
  const contextType = context.mode

  if(context.mode != '2d'){
    console.log(`GLSL version: ${ctx.getParameter(ctx.SHADING_LANGUAGE_VERSION)}`)
    ctx.pixelStorei(ctx.UNPACK_ALIGNMENT, 1)
  }
  if(exportGPUSpecs) getParams(ctx)
  
  switch(context.mode){
    case '2d':
    break
    default:
      ctx.viewport(0, 0, c.width, c.height)
    break
  }

  if(attachToBody){
    c.style.display    = 'block'
    c.style.position   = 'absolute'
    c.style.left       = '50vw'
    c.style.top        = '50vh'
    c.style.transform  = 'translate(-50%, -50%)'
    //c.style.border     = '1px solid #fff3'
    //c.style.background = '#000'
    document.body.appendChild(c)
  }
  
  var rsz, ret
  const Resize = e => {
    var margin = ret.margin
    var b = document.body
    var n
    var d = c.width !== 0 ? c.height / c.width : 1
    if(b.clientHeight/b.clientWidth
           * (renderer.fit=="contain" ? 1 : -1) > d
           * (renderer.fit=="contain" ? 1 : -1)){
      c.style.width = `${(n=b.clientWidth) - margin*2}px`
      c.style.height = `${n*d - margin*2}px`
    }else{
      c.style.height = `${(n=b.clientHeight) - margin*2}px`
      c.style.width = `${n/d - margin*2}px`
    }
  }
  
  window.addEventListener('resize', 
             rsz = e => { renderer.Resize() })
  ret = {
    c, ctx, contextType, t:0, alpha,
    width, height, x, y, z, attachToBody,
    roll, pitch, yaw, fov, context,
    offsetX, offsetY, offsetZ, fit,
    ready: false, ambientLight, clearColor,
    pointLights, pointLightCols, dataArray, glowQueue,
    alphaQueue, particleQueue, lineQueue, active,
    cameraMode, showCrosshair, crosshairSel,
    crosshairMap, pageX, pageY, mouseX, mouseY, frameCount,
    mouseButton, rsz, margin, optionalPlugins, fogColor,
    rotationMode, Resize
  }
  ret[contextType == '2d' ? 'ctx' : 'gl'] = ctx
  var renderer = ret
             
  renderer.ActualPosition  = () => {
    var ret = {x: 0, y: 0, z: 0,
               roll: 0, pitch: 0, yaw: 0}
    switch(renderer.cameraMode){
      case 'fps':
        ret.x     = -renderer.x
        ret.y     = -renderer.y
        ret.z     = -renderer.z
        ret.roll  = -renderer.roll
        ret.pitch = -renderer.pitch
        ret.yaw   = -renderer.yaw
      break
      case 'default':
        
        var rx = 0
        var ry = 0
        var rz = -renderer.z
        var p, d
        switch(renderer.rotationMode){
          case 0:
            p = Math.atan2(ry, rz) + renderer.pitch
            d = Math.hypot(ry, rz)
            ry = S(p) * d
            rz = C(p) * d
            p = Math.atan2(rx, rz) - renderer.yaw
            d = Math.hypot(rx, rz)
            rx = S(p) * d
            rz = C(p) * d
            p = Math.atan2(rx, ry) - renderer.roll
            d = Math.hypot(rx, ry)
            rx = S(p) * d
            ry = C(p) * d
          break
          case 1:
            p = Math.atan2(rx, ry) - renderer.roll
            d = Math.hypot(rx, ry)
            rx = S(p) * d
            ry = C(p) * d
            p = Math.atan2(rx, rz) - renderer.yaw
            d = Math.hypot(rx, rz)
            rx = S(p) * d
            rz = C(p) * d
            p = Math.atan2(ry, rz) + renderer.pitch
            d = Math.hypot(ry, rz)
            ry = S(p) * d
            rz = C(p) * d
          break
          case 2:
            p = Math.atan2(rx, rz) - renderer.yaw
            d = Math.hypot(rx, rz)
            rx = S(p) * d
            rz = C(p) * d
            p = Math.atan2(ry, rz) + renderer.pitch
            d = Math.hypot(ry, rz)
            ry = S(p) * d
            rz = C(p) * d
            p = Math.atan2(rx, ry) - renderer.roll
            d = Math.hypot(rx, ry)
            rx = S(p) * d
            ry = C(p) * d
          break
          case 3:
            p = Math.atan2(rx, ry) - renderer.roll
            d = Math.hypot(rx, ry)
            rx = S(p) * d
            ry = C(p) * d
            p = Math.atan2(ry, rz) + renderer.pitch
            d = Math.hypot(ry, rz)
            ry = S(p) * d
            rz = C(p) * d
            p = Math.atan2(rx, rz) - renderer.yaw
            d = Math.hypot(rx, rz)
            rx = S(p) * d
            rz = C(p) * d
          break
        }
        
        ret.x     = rx
        ret.y     = ry
        ret.z     = rz
        ret.roll  = -renderer.roll
        ret.pitch = renderer.pitch
        ret.yaw   = -renderer.yaw
      break
    }
    return ret
  }
  
  rsz()
  
  const Clear = () => {
    switch(contextType){
      case '2d': 
        c.width = renderer.c.width
      break
      default:
        ctx.clearColor(...HexToRGB(renderer.clearColor), 1.0)
        ctx.clear(ctx.COLOR_BUFFER_BIT)
        ctx.clear(ctx.DEPTH_BUFFER_BIT)
      break
    }
  }
  renderer['Clear'] = Clear
    
  const NullDraw = () => { }
  AnimationLoop(renderer, 'NullDraw')

  const Draw = (geometry, sortedPass = false, penumbraPass = false) => {
    if(geometry?.shader){
      var shader = geometry.shader
      var dset   = shader.datasets[geometry.datasetIdx]
      var sProg  = dset.program
      
      if(geometry.cullFace){
        ctx.enable(ctx.CULL_FACE)
        ctx.cullFace(geometry.cullFace == 'back' ? ctx.BACK : ctx.FRONT)
      }else{
        ctx.disable(ctx.CULL_FACE)
        ctx.enable(ctx.BLEND)
        ctx.blendFunc(ctx.SRC_ALPHA, ctx.ONE)
      }
      if(geometry.disableDepthTest){
        ctx.disable(ctx.DEPTH_TEST)
      }else{
        ctx.enable(ctx.DEPTH_TEST)
      }
      if(geometry.alpha != 1 ||
         geometry.isLine ||
         geometry.isParticle ||
         geometry.isLight ||
         geometry.isSprite ||
         geometry.shapeArrayIsSprite
         ) {
        ctx.blendFunc(ctx.SRC_ALPHA, ctx.ONE)
        ctx.enable(ctx.BLEND)
        //if(geometry.alpha == 1) {
        //  ctx.cullFace(ctx.FRONT)
        //}
      }else{
        //ctx.disable(ctx.CULL_FACE)
        if(geometry.shapeType != 'sprite' ||
           (geometry.shapeType != 'point light' && geometry.showSource)){
          ctx.disable(ctx.BLEND)
        }
      }

      var equirectangularPlugin, omitSplitCheck
      renderer.optionalPlugins.map((plugin) => {
        switch(plugin.name) {
          case 'post processing':
            switch(plugin.value){
              case 'equirectangular':
                if(!!plugin.enabled){
                  equirectangularPlugin = true
                  renderer.equirectangularPlugin = true
                  omitSplitCheck = !!(plugin.params.indexOf('omitsplitcheck') != -1)
                }
                break
              default:
                equirectangularPlugin = false
                renderer.equirectangularPlugin = false
              break
            }
          break
        }
      })
      
      if(typeof geometry?.shader != 'undefined'){
        
        // depth + alpha bugfix
        if(!sortedPass && (geometry.isSprite ||
           geometry.shapeArrayIsSprite || (geometry.isLight && geometry.showSource))) {
          var queueType
          switch(geometry.shapeType){
            case 'sprite'  : case 'point light': queueType = 'alphaQueue'; break
          }
          renderer[queueType] = [{
            x: geometry.x,
            y: geometry.y,
            z: geometry.z,
            roll: geometry.roll,
            pitch: geometry.pitch,
            yaw: geometry.yaw,
            size: geometry.size,
            shapeType: geometry.shapeType,
            vertices: geometry.vertices,
            offsets: geometry.offsets,
            //vertices: structuredClone(geometry.vertices),
            //offsets: structuredClone(geometry.offsets),
            geometry
          }, ...renderer[queueType]]
          
        }else{
          if(geometry.glow){
            var queueType = 'glowQueue'
            renderer[queueType] = [{
              x: geometry.x,
              y: geometry.y,
              z: geometry.z,
              roll: geometry.roll,
              pitch: geometry.pitch,
              yaw: geometry.yaw,
              size: geometry.size,
              shapeType: geometry.shapeType,
              //vertices: structuredClone(geometry.vertices),
              //offsets: structuredClone(geometry.offsets),
              geometry
            }, ...renderer[queueType]]
          }
          if(!sortedPass && (geometry.isLine || geometry.isParticle)) {
            var queueType
            switch(geometry.shapeType){
              case 'particles' :               queueType= 'particleQueue'; break
              case 'lines'     :               queueType = 'lineQueue'; break
            }
            renderer[queueType] = [{
              x: geometry.x,
              y: geometry.y,
              z: geometry.z,
              roll: geometry.roll,
              pitch: geometry.pitch,
              yaw: geometry.yaw,
              size: geometry.size,
              shapeType: geometry.shapeType,
              vertices: geometry.vertices,
              offsets: geometry.offsets,
              //vertices: structuredClone(geometry.vertices),
              //offsets: structuredClone(geometry.offsets),
              geometry
            }, ...renderer[queueType]]
          }
          
          if(geometry.isShapeArray) ProcessShapeArray(geometry)

          ctx.useProgram( sProg )

          ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER,
            geometry.flatShading ? ctx.NEAREST : ctx.LINEAR);
            
          ctx.uniform1f(ctx.getUniformLocation( dset.program, 'camRotationMode'),
                        renderer.rotationMode)
                        
          dset.optionalAttributes.map((attribute) => {
            if(typeof attribute?.loc !== ''){
              switch(attribute.name){
                case 'custom':
                  if(attribute.buffer == '') {
                    attribute.buffer = ctx.createBuffer()
                  }
                  if(attribute.indexBuffer == '') {
                    attribute.indexBuffer= ctx.createBuffer()
                    attribute.Indices = new Uint32Array( Array(attribute.value.length/attribute.stride).fill().map((v,i)=>i) )
                  }

                  ctx.bindBuffer(ctx.ARRAY_BUFFER, attribute.buffer)
                  ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array(attribute.value), ctx.STATIC_DRAW)
                  ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, attribute.indexBuffer)
                  ctx.bufferData(ctx.ELEMENT_ARRAY_BUFFER, attribute.Indices, ctx.STATIC_DRAW)
                  
                  if((attribute.loc = ctx.getAttribLocation(dset.program, attribute.attributeName)) != -1){
                    ctx.vertexAttribPointer(attribute.loc,
                                            attribute.stride,
                                            attribute.dataType,
                                            attribute.normalized, 0, 0)
                                            
                    ctx.enableVertexAttribArray(attribute.loc)
                    ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, null)
                    ctx.bindBuffer(ctx.ARRAY_BUFFER, null)
                  }
                break
              }
            }
          })

            
          for(var m = 0; m < ((equirectangularPlugin && !omitSplitCheck) ? 2 : 1); m++){
            
            // rotation mode
            ctx.uniform1f(dset.locRotationMode, geometry.rotationMode)
            
            // plugins
            renderer.locPlugin = ctx.getUniformLocation(dset.program, "plugin")
            renderer.locOmitSplitCheck = ctx.getUniformLocation(dset.program, "omitSplitCheck")
            renderer.locSplitCheckPass = ctx.getUniformLocation(dset.program, "splitCheckPass")
            ctx.uniform1f(renderer.locPlugin, equirectangularPlugin ? 1 : 0)
            ctx.uniform1f(renderer.locOmitSplitCheck, omitSplitCheck ? 1 : 0)
            ctx.uniform1f(renderer.locSplitCheckPass, m)
            
            if(geometry.showBounding) {
              var bounding = ShowBounding(geometry, renderer, geometry.showBounding, equirectangularPlugin, omitSplitCheck, m)
            }
            
            if(geometry.shapeType == 'particles' || geometry.isParticle ||
               geometry.shapeType == 'lines' || geometry.isLine) {
                 
              renderer.ctx.blendFunc(ctx.ONE, ctx.SRC_ALPHA);
              renderer.ctx.enable(ctx.BLEND)
              
              ctx.uniform1f(dset.locPointSize,       geometry.size * (penumbraPass ? 3.0 : 1.0))
              if(geometry.shapeType  == 'lines') ctx.lineWidth(geometry.size * (penumbraPass ? 3.0 : 1.0))
              ctx.uniform1f(dset.locIsParticle,      geometry.isParticle)
              ctx.uniform1f(dset.locIsLine,          geometry.isLine)
              ctx.uniform1f(dset.locPenumbraPass,    geometry.penumbraPass ? 1 : 0)
              
              ctx.uniform1f(dset.locT,        renderer.t)
              ctx.uniform1f(dset.locColorMix, geometry.colorMix)
              ctx.uniform1f(dset.locIsSprite, geometry.isSprite ? 1.0 : 0.0)
              ctx.uniform1f(dset.locShapeArrayIsSprite, geometry.shapeArrayIsSprite ? 1.0 : 0.0)
              ctx.uniform1f(dset.locOverrideSpriteShapeArrayOrientation, geometry.overrideSpriteShapeArrayOrientation ? 1.0 : 0.0)
              ctx.uniform1f(dset.locIsLight,         geometry.isLight)
              
              ctx.uniform1f(dset.locCameraMode,      
                            renderer.cameraMode.toLowerCase() == 'fps' ? 1.0 : 0.0)
                            
              ctx.uniform1f(dset.locAlpha,           Math.min(1, Math.max(0,
                                                      penumbraPass ?
                                                      geometry.alpha *
                                                        geometry.penumbra :
                                                      geometry.alpha)))
              ctx.uniform3f(dset.locColor,           ...HexToRGB(geometry.color))
              ctx.uniform1f(dset.locAmbientLight,    ambLight / 8)
              ctx.uniform2f(dset.locResolution,      renderer.width, renderer.height)
              ctx.uniform3f(dset.locCamPos,          renderer.x, renderer.y, renderer.z)
              ctx.uniform3f(dset.locCamOri,          renderer.roll, renderer.pitch, renderer.yaw)
              ctx.uniform3f(dset.locGeoPos,          geometry.x + renderer.offsetX,
                                                     geometry.y + renderer.offsetY,
                                                     geometry.z + renderer.offsetZ)
              ctx.uniform3f(dset.locGeoOri,          geometry.roll, geometry.pitch, geometry.yaw)
              ctx.uniform1f(dset.locFov,             renderer.fov)
              ctx.uniform1f(dset.locEquirectangular, geometry.equirectangular ? 1.0 : 0.0)
              ctx.uniform1f(dset.locRenderNormals,   0)

              // vertices
              if(geometry?.vertices?.length) {
                var tvib, tgvb, tgvi, tvertices, s1, s2
                if(geometry.isLine){
                  tvertices = []
                  var d = renderer.fov
                  var l = geometry.vertices.length
                  var nx, ny, nz, p1, p2
                  var X3, Y3, Z3, X4, Y4, Z4, pa, pb, pc
                  var X0a, Y0a, Z0a, X1a, Y1a, Z1a
                  var X2a, Y2a, Z2a, X0b, Y0b, Z0b
                  var X1b, Y1b, Z1b, X2b, Y2b, Z2b
                  var p0a, p1a, p2a, p0b, p1b, p2b
                  for(var i = 0; i < l; i+=6){
                    if(i<6){
                      if(geometry.closePath){
                        s1 = geometry.size * (penumbraPass ? 4 : 1) / 50 //* 2**.5/2
                        X0a = geometry.vertices[0]
                        Y0a = geometry.vertices[1]
                        Z0a = geometry.vertices[2]
                        X0b = geometry.vertices[3]
                        Y0b = geometry.vertices[4]
                        Z0b = geometry.vertices[5]
                      }else{
                        s1 = geometry.size * (penumbraPass ? 4 : 1) / 50 //* 2**.5/2
                        X0a = geometry.vertices[0]
                        Y0a = geometry.vertices[1]
                        Z0a = geometry.vertices[2]
                        X0b = geometry.vertices[3]
                        Y0b = geometry.vertices[4]
                        Z0b = geometry.vertices[5]
                      }
                    }else{
                      s1 = geometry.size * (penumbraPass ? 4 : 1) / 50
                      X0a = geometry.vertices[i-6+0]
                      Y0a = geometry.vertices[i-6+1]
                      Z0a = geometry.vertices[i-6+2]
                      X0b = geometry.vertices[i-6+3]
                      Y0b = geometry.vertices[i-6+4]
                      Z0b = geometry.vertices[i-6+5]
                    }
                    X1a = geometry.vertices[i+0]
                    Y1a = geometry.vertices[i+1]
                    Z1a = geometry.vertices[i+2]
                    X1b = geometry.vertices[i+3]
                    Y1b = geometry.vertices[i+4]
                    Z1b = geometry.vertices[i+5]

                    if(i<l-6){
                      s2 = geometry.size * (penumbraPass ? 4 : 1) / 50
                      X2a = geometry.vertices[i+6+0]
                      Y2a = geometry.vertices[i+6+1]
                      Z2a = geometry.vertices[i+6+2]
                      X2b = geometry.vertices[i+6+3]
                      Y2b = geometry.vertices[i+6+4]
                      Z2b = geometry.vertices[i+6+5]

                    }else{
                      if(geometry.closePath){
                        s2 = geometry.size * (penumbraPass ? 4 : 1) / 50
                        X2a = geometry.vertices[i+0]
                        Y2a = geometry.vertices[i+1]
                        Z2a = geometry.vertices[i+2]
                        X2b = geometry.vertices[i+3]
                        Y2b = geometry.vertices[i+4]
                        Z2b = geometry.vertices[i+5]

                        X2a = geometry.vertices[i+0]
                        Y2a = geometry.vertices[i+1]
                        Z2a = geometry.vertices[i+2]
                        X2b = geometry.vertices[i+3]
                        Y2b = geometry.vertices[i+4]
                        Z2b = geometry.vertices[i+5]
                      }else{
                        s2 = geometry.size * (penumbraPass ? 4 : 1) / 50 //* 2 **.5/2
                        X2a = geometry.vertices[i+0]
                        Y2a = geometry.vertices[i+1]
                        Z2a = geometry.vertices[i+2]
                        X2b = geometry.vertices[i+3]
                        Y2b = geometry.vertices[i+4]
                        Z2b = geometry.vertices[i+5]

                      }
                    }
                    p0a = GetShaderCoord(X0a, Y0a, Z0a, geometry, renderer)
                    p0b = GetShaderCoord(X0b, Y0b, Z0b, geometry, renderer)
                    if(p0a && p0b){
                      pa  = Math.atan2(p0b[0]-p0a[0], p0b[1]-p0a[1]) + Math.PI * 20 + Math.PI/2

                      p1a = GetShaderCoord(X1a, Y1a, Z1a, geometry, renderer)
                      p1b = GetShaderCoord(X1b, Y1b, Z1b, geometry, renderer)
                      if(p1a && p1b){
                        pb  = Math.atan2(p1b[0]-p1a[0], p1b[1]-p1a[1]) + Math.PI * 20 + Math.PI/2

                        p2a = GetShaderCoord(X2a, Y2a, Z2a, geometry, renderer)
                        p2b = GetShaderCoord(X2b, Y2b, Z2b, geometry, renderer)
                        if(p1a && p1b){
                          pc  = Math.atan2(p2b[0]-p2a[0], p2b[1]-p2a[1]) + Math.PI * 20 + Math.PI/2
                          
                          if(Math.abs(pa-pb) > Math.PI){
                            if(pa < pb) {
                              pa += Math.PI*2
                            }else{
                              pa -= Math.PI*2
                            }
                          }
                          p1 = (pa+pb)/2
                          
                          if(Math.abs(pb-pc) > Math.PI){
                            if(pb < pc) {
                              pb += Math.PI*2
                            }else{
                              pb -= Math.PI*2
                            }
                          }
                          
                          p2 = (pb+pc)/2
                          
                          if(geometry.closePath && i < 6){
                            //p1 -= Math.PI/4
                          }
                          
                          p1a[0] -= renderer.width / 2
                          p1a[1] -= renderer.height / 2
                          p1b[0] -= renderer.width / 2
                          p1b[1] -= renderer.height / 2
                          
                          p1a[0] /= d / 2
                          p1a[1] /= d / 2
                          p1b[0] /= d / 2
                          p1b[1] /= d / 2
                          
                          //if(geometry.closePath && i == l-12){
                            //p1 -= Math.PI/4
                          //  p2 += Math.PI/4
                          //}
                          if(geometry.closePath && i == l-6){
                            //p1 += Math.PI/4
                            p2 = (pc+pb)/2
                          }
                          nz = p1a[2]
                          nx = p1a[0] + S(p1) * s1 / nz
                          ny = p1a[1] + C(p1) * s1 / nz
                          tvertices.push(nx, -ny, nz)
                          nz = p1a[2]
                          nx = p1a[0] - S(p1) * s1 / nz
                          ny = p1a[1] - C(p1) * s1 / nz
                          tvertices.push(nx, -ny, nz)
                          nz = p1b[2]
                          nx = p1b[0] - S(p2) * s2 / nz
                          ny = p1b[1] - C(p2) * s2 / nz
                          tvertices.push(nx, -ny, nz)
                          
                          nz = p1b[2]
                          nx = p1b[0] - S(p2) * s2 / nz
                          ny = p1b[1] - C(p2) * s2 / nz
                          tvertices.push(nx, -ny, nz)
                          nz = p1b[2]
                          nx = p1b[0] + S(p2) * s2 / nz
                          ny = p1b[1] + C(p2) * s2 / nz
                          tvertices.push(nx, -ny, nz)
                          nz = p1a[2]
                          nx = p1a[0] + S(p1) * s1 / nz
                          ny = p1a[1] + C(p1) * s1 / nz
                          tvertices.push(nx, -ny, nz)
                          
                          if(1 && i == l - 6 && geometry.closePath){
                            p2a[0] -= renderer.width / 2
                            p2a[1] -= renderer.height / 2
                            p2b[0] -= renderer.width / 2
                            p2b[1] -= renderer.height / 2
                            p2a[0] /= d / 2
                            p2a[1] /= d / 2
                            p2b[0] /= d / 2
                            p2b[1] /= d / 2
                            
                            X1a = geometry.vertices[0]
                            Y1a = geometry.vertices[1]
                            Z1a = geometry.vertices[2]
                            X1b = geometry.vertices[3]
                            Y1b = geometry.vertices[4]
                            Z1b = geometry.vertices[5]
                            p1a = GetShaderCoord(X1a, Y1a, Z1a, geometry, renderer)
                            p1b = GetShaderCoord(X1b, Y1b, Z1b, geometry, renderer)
                            p1a[0] -= renderer.width / 2
                            p1a[1] -= renderer.height / 2
                            p1b[0] -= renderer.width / 2
                            p1b[1] -= renderer.height / 2
                            p1a[0] /= d / 2
                            p1a[1] /= d / 2
                            p1b[0] /= d / 2
                            p1b[1] /= d / 2
                            pb  = Math.atan2(p1b[0]-p1a[0], p1b[1]-p1a[1]) + Math.PI * 20 + Math.PI/2
                            
                            if(Math.abs(pc-pb) > Math.PI){
                              if(pc < pb) {
                                pc += Math.PI*2
                              }else{
                                pc -= Math.PI*2
                              }
                            }
                            p1 = (pc+pb)/2
                            p2 = (pa+pb)/2
                            
                            nz = p1a[2]
                            nx = p1a[0] + S(p2) * s1 / nz
                            ny = p1a[1] + C(p2) * s1 / nz
                            tvertices.push(nx, -ny, nz)
                            nz = p1a[2]
                            nx = p1a[0] - S(p2) * s1 / nz
                            ny = p1a[1] - C(p2) * s1 / nz
                            tvertices.push(nx, -ny, nz)
                            nz = p2b[2]
                            nx = p2b[0] - S(p1) * s2 / nz
                            ny = p2b[1] - C(p1) * s2 / nz
                            tvertices.push(nx, -ny, nz)
                            
                            nz = p2b[2]
                            nx = p2b[0] - S(p1) * s2 / nz
                            ny = p2b[1] - C(p1) * s2 / nz
                            tvertices.push(nx, -ny, nz)
                            nz = p2b[2]
                            nx = p2b[0] + S(p1) * s2 / nz
                            ny = p2b[1] + C(p1) * s2 / nz
                            tvertices.push(nx, -ny, nz)
                            nz = p1a[2]
                            nx = p1a[0] + S(p2) * s1 / nz
                            ny = p1a[1] + C(p2) * s1 / nz
                            tvertices.push(nx, -ny, nz)
                          }
                        }
                      }
                    }
                  }
                  tvertices = new Float32Array(tvertices)

                  // vertics, indices
                  tgvb = ctx.createBuffer()
                  ctx.bindBuffer(ctx.ARRAY_BUFFER, tgvb)
                  ctx.bufferData(ctx.ARRAY_BUFFER, tvertices, ctx.STATIC_DRAW)
                  ctx.bindBuffer(ctx.ARRAY_BUFFER, null)
                  tgvi = new Uint32Array( Array(tvertices.length/3).fill().map((v,i)=>i) )
                  tvib = ctx.createBuffer()
                  ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, tvib)
                  ctx.bufferData(ctx.ELEMENT_ARRAY_BUFFER, tgvi, ctx.STATIC_DRAW)
                  ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, null)
                } else {
                  tvertices = geometry.vertices
                  tvib = geometry.Vertex_Index_Buffer
                  tgvb = geometry.vertex_buffer
                  tgvi = geometry.vIndices
                }
                
                if(geometry.isPartitioned){
                  tvertices = new Float32Array(geometry.partitions.parts[0].vertices)
                }
                
                var toffsets = []
                for(var i = 0; i < geometry.vertices.length; i+=3){
                  toffsets.push(geometry.offsets[i+0],
                                geometry.offsets[i+1],
                                geometry.offsets[i+2])
                  toffsets.push(geometry.offsets[i+0],
                                geometry.offsets[i+1],
                                geometry.offsets[i+2])
                  toffsets.push(geometry.offsets[i+0],
                                geometry.offsets[i+1],
                                geometry.offsets[i+2])
                }
                toffsets = new Float32Array(toffsets)
                var toIndices = new Uint32Array( Array(toffsets.length/3).fill().map((v,i)=>i) )
                
                ctx.bindBuffer(ctx.ARRAY_BUFFER, tgvb)
                ctx.bufferData(ctx.ARRAY_BUFFER, tvertices, ctx.STATIC_DRAW)
                ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, tvib)
                ctx.bufferData(ctx.ELEMENT_ARRAY_BUFFER, tgvi, ctx.STATIC_DRAW)
                ctx.bindBuffer(ctx.ARRAY_BUFFER, tgvb)
                ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, tvib)
                dset.locPosition = ctx.getAttribLocation(dset.program, "position")
                ctx.vertexAttribPointer(dset.locPosition, 3, ctx.FLOAT, false, 0, 0)
                ctx.enableVertexAttribArray(dset.locPosition)

                if(!geometry.isLine){  // to be removed in order to enable line offsets
                  ctx.bindBuffer(ctx.ARRAY_BUFFER, geometry.offset_buffer)
                  ctx.bufferData(ctx.ARRAY_BUFFER, toffsets, ctx.STATIC_DRAW)
                  ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, geometry.Offset_Index_Buffer)
                  ctx.bufferData(ctx.ELEMENT_ARRAY_BUFFER, toIndices, ctx.STATIC_DRAW)
                  dset.locOffset = ctx.getAttribLocation(dset.program, "offset")
                  ctx.vertexAttribPointer(dset.locOffset, 3, ctx.FLOAT, false, 0, 0)
                  ctx.enableVertexAttribArray(dset.locOffset)
                }
                
                if(geometry.textureMode == 'canvas'){
                  ctx.activeTexture(ctx.TEXTURE2)
                  BindImage(ctx, geometry.canvasTexture, dset.supplementalTexture, 'canvas', renderer.t, geometry)
                  ctx.uniform1i(dset.locSupplementalTexture, 2)
                  ctx.uniform1f(dset.locSupplementalTextureMix, geometry.canvasTextureMix)
                }

                if(geometry.isLine){  // draw lines or particles
                  ctx.drawElements(ctx.TRIANGLES, tvertices.length/3|0, ctx.UNSIGNED_INT,0)
                }else{
                  ctx.drawElements(ctx.POINTS, geometry.vertices.length/3|0, ctx.UNSIGNED_INT,0)
                }

                ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, null)
                ctx.bindBuffer(ctx.ARRAY_BUFFER, null)
              }
              
              renderer.ctx.blendFunc(ctx.ONE, ctx.ZERO)
              renderer.ctx.disable(ctx.BLEND)
              
              if(penumbraPass) return
              
            }else{  // not particles
              
              ctx.activeTexture(ctx.TEXTURE0)
              //ctx.bindTexture(ctx.TEXTURE_2D, dset.texture)
              ctx.uniform1i(dset.locTexture, dset.texture)
              ctx.bindTexture(ctx.TEXTURE_2D, dset.texture)
              
              if(geometry.heightMap){
                ctx.activeTexture(ctx.TEXTURE4)
                ctx.uniform1i(dset.locHeightMap, 4)
                //ctx.bindTexture(ctx.TEXTURE_2D, dset.heightTexture)
                BindImage(ctx, dset.heightResource, dset.heightTexture, geometry.heightMapIsCanvas ? 'canvas' : geometry.heightTextureMode, renderer.t, geometry)
                ctx.uniform1i(dset.locHeightTexture, dset.heightTexture)
                ctx.uniform1f(dset.locUseHeightMap, 1)
                ctx.uniform1f(dset.locHeightMapIntensity, geometry.heightMapIntensity)
                ctx.uniform1f(dset.locMaxHeightmap, geometry.maxHeightmap)
                ctx.uniform1f(dset.locEquirectangularHeightmap, geometry.equirectangularHeightmap ? 1.0 : 0.0)
                ctx.bindTexture(ctx.TEXTURE_2D, dset.heightTexture)
                ctx.activeTexture(ctx.TEXTURE0)
              }else{
                ctx.uniform1f(dset.locUseHeightMap, 0)
              }
              
              
              // point lights
              ctx.uniform1f(dset.locPointLightCount, renderer.pointLights.length)
              var pldata = []
              var plcols = []
              renderer.pointLights.map(geometry => {
                pldata.push(geometry.x, geometry.y, geometry.z, geometry.lum)
                let col = HexToRGB(geometry.color)
                plcols.push(...HexToRGB(geometry.color), 1.0)
              })
              if(pldata.length){
                ctx.uniform4fv(dset.locPointLights, pldata)
                ctx.uniform4fv(dset.locPointLightCols, plcols)
              }
              
              var ambLight = renderer.ambientLight

              dset.optionalLighting.map(lighting => {
                switch(lighting.name){
                  case 'ambientLight':
                    ambLight = lighting.value
                  break
                  default:
                  break
                }
              })
              
              ctx.useProgram( sProg )
              
              if(!renderer.hasFog){
                ctx.uniform1f(dset.locFog, 0.0)
                ctx.uniform3f(dset.locFogColor, ...renderer.fogColor)
              }

              dset.optionalUniforms.map((uniform) => {
                if(uniform.enabled){
                  if(typeof uniform?.loc === 'object'){
                    if(uniform.dataType == 'uniform4f'){
                      ctx[uniform.dataType](uniform.loc, ...uniform.value)
                    }else{
                      ctx[uniform.dataType](uniform.loc, uniform.value)
                    }
                    uniform.locFlatShading = ctx.getUniformLocation(dset.program, uniform.flatShadingUniform)
                    ctx.uniform1f(uniform.locFlatShading,   uniform.flatShading ? 1.0 : 0.0)
                    switch(uniform.name){
                      case 'fog':
                        ctx.uniform1f(dset.locFog, uniform.value)
                        ctx.uniform3f(dset.locFogColor, ...HexToRGB(uniform.color))
                      break
                      case 'reflection':
                        ctx.activeTexture(ctx.TEXTURE1)
                        if(uniform.canvasTexture){
                          if(typeof uniform.refTexture == 'undefined'){
                            uniform.refTexture = ctx.createTexture()
                          }
                          ctx.bindTexture(ctx.TEXTURE_2D, uniform.refTexture)
                          BindImage(ctx, uniform.canvasTexture,  uniform.refTexture,'canvas', renderer.t, uniform)
                        }else{
                          var l
                          let suffix = typeof uniform.map != 'object' ? (l=uniform.map.split('.'))[l.length-1].toLowerCase() : ''
                          
                          if(suffix == 'mp4' || suffix == 'webm' || suffix == 'avi' ||
                             suffix == 'mkv' || suffix == 'ogv'){
                            uniform.textureMode = 'video'
                          }
                          if(suffix == 'jpg' || suffix == 'webp' || suffix == 'gif' ||
                             suffix == 'png' || suffix == 'bmp'){
                            uniform.textureMode = 'image'
                          }
                          if(uniform.omap != uniform.map) uniform.rebindTextures = true
                          if(uniform.textureMode == 'image' && uniform.rebindTextures){
                            uniform.rebindTextures = false
                            uniform.omap = uniform.map
                            console.log('rebinding reflection texture')
                            if(cache.textures.filter(v=>v.url == uniform.map).length == 0 ||
                               !cache.textures.filter(v=>v.url == uniform.map)[0].resource?.width){
                              var image = new Image()
                              uniform.refTexture = ctx.createTexture()
                              uniform.image = image
                              cache.textures.push({
                                url: uniform.map,
                                resource: image,
                                texture: uniform.refTexture
                              })
                              image.onload = async () => {
                                ctx.activeTexture(ctx.TEXTURE1)
                                BindImage(ctx, uniform.image,
                                uniform.refTexture, uniform.textureMode, renderer.t, uniform)
                              }
                              fetch(uniform.map).then(res=>res.blob()).then(data => {
                                image.src = URL.createObjectURL(data)
                              })
                            }else{
                              console.log('resource found in cache. using it')
                              cacheItem = cache.textures.filter(v=>v.url == uniform.map)[0]
                              uniform.image = cacheItem.resource
                              uniform.refTexture = ctx.createTexture() //cacheItem.texture
                              BindImage(ctx, uniform.image,
                                uniform.refTexture, uniform.textureMode, renderer.t, uniform)
                            }
                          }
                          if(uniform.textureMode == 'video'){
                            if(uniform.rebindTextures){
                              uniform.omap = uniform.map
                              uniform.rebindTextures = false
                              if(uniform.involveCache && (cacheItem=cache.textures.filter(v=>v.url == dset.iURL)).length){
                                console.log('found video in cache... using it')
                                uniform.video = cacheItem[0].resource
                                //uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                                dset.texture = cacheItem[0].texture
                                //gl.activeTexture(gl.TEXTURE0)
                                //BindImage(gl, uniform.video, dset.texture, uniform.textureMode, -1, {map: textureURL})
                              }else{
                                uniform.video = document.createElement('video')
                                uniform.video.muted = true
                                uniform.video.addEventListener('canplay', () =>{
                                  uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                                })
                                uniform.video.loop = true
                                if(!uniform.muted && !audioConsent) {
                                  audioConsent = true
                                  GenericPopup('play audio OK?', true, ()=>{
                                    uniform.video.muted = false
                                    uniform.video.currentTime = 0
                                    //uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.video.playbackSpeed
                                    uniform.video.play()
                                  })
                                }
                                uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                                uniform.video.oncanplay = async () => {
                                  uniform.video.play()
                                }
                                //gl.activeTexture(gl.TEXTURE0)
                                //BindImage(gl, uniform.video, dset.texture, uniform.textureMode, -1, {map: textureURL})
                                cache.textures.push({
                                  url: uniform.map,
                                  resource: uniform.video,
                                  texture: dset.texture
                                })
                                fetch(uniform.map).then(res=>res.blob()).then(data => {
                                  uniform.video.src = URL.createObjectURL(data)
                                })
                              }
                            }
                          
                            BindImage(ctx, uniform.video,  uniform.refTexture, uniform.textureMode, renderer.t, uniform)
                          }
                        }
                        ctx.activeTexture(ctx.TEXTURE1)
                        ctx.uniform1i(uniform.locRefTexture, 1)
                        ctx.uniform1f(uniform.locRefTheta, uniform.theta)
                        ctx.bindTexture(ctx.TEXTURE_2D, uniform.refTexture)
                        
                        ctx.uniform1f(uniform.locRefOmitEquirectangular,
                             ( geometry.shapeType == 'rectangle' ||
                               geometry.shapeType == 'point light' ||
                               geometry.shapeType == 'sprite' ) ? 1.0 : 0.0)
                      break
                      case 'refraction':
                        ctx.activeTexture(ctx.TEXTURE5)
                        if(uniform.canvasTexture){
                          if(typeof uniform.refractionTexture == 'undefined'){
                            uniform.refractionTexture = ctx.createTexture()
                          }
                          ctx.bindTexture(ctx.TEXTURE_2D, uniform.refractionTexture)
                          BindImage(ctx, uniform.canvasTexture,  uniform.refractionTexture, 'canvas', renderer.t, uniform)
                        }else{
                          var l
                          let suffix = typeof uniform.map != 'object' ? (l=uniform.map.split('.'))[l.length-1].toLowerCase() : ''
                          if(suffix == 'mp4' || suffix == 'webm' || suffix == 'avi' ||
                             suffix == 'mkv' || suffix == 'ogv'){
                            uniform.textureMode = 'video'
                          }
                          if(suffix == 'jpg' || suffix == 'webp' || suffix == 'gif' ||
                             suffix == 'png' || suffix == 'bmp'){
                            uniform.textureMode = 'image'
                          }
                          if(uniform.omap != uniform.map) uniform.rebindTextures = true
                          if(uniform.textureMode == 'image' && uniform.rebindTextures){
                            uniform.rebindTextures = false
                            uniform.omap = uniform.map
                            if(cache.textures.filter(v=>v.url == uniform.map).length == 0 ||
                               !cache.textures.filter(v=>v.url == uniform.map)[0].resource?.width){
                              var image = new Image()
                              uniform.refractionTexture = ctx.createTexture()
                              uniform.image = image
                              cache.textures.push({
                                url: uniform.map,
                                resource: image,
                                texture: uniform.refractionTexture
                              })
                              image.onload = async () => {
                                ctx.activeTexture(ctx.TEXTURE5)
                                BindImage(ctx, uniform.image,
                                uniform.refractionTexture, uniform.textureMode, renderer.t, uniform)
                              }
                              fetch(uniform.map).then(res=>res.blob()).then(data => {
                                image.src = URL.createObjectURL(data)
                              })
                              
                            }else{
                              console.log('resource found in cache. using it')
                              cacheItem = cache.textures.filter(v=>v.url == uniform.map)[0]
                              uniform.image = cacheItem.resource
                              uniform.refractionTexture= ctx.createTexture() //cacheItem.texture
                              BindImage(ctx, uniform.image,
                                uniform.refractionTexture, uniform.textureMode, renderer.t, uniform)
                            }
                          }
                          if(uniform.textureMode == 'video'){
                            if(uniform.rebindTextures){
                              uniform.omap = uniform.map
                              uniform.rebindTextures = false
                              if(uniform.involveCache && (cacheItem=cache.textures.filter(v=>v.url == dset.iURL)).length){
                                console.log('found video in cache... using it')
                                uniform.video = cacheItem[0].resource
                                //uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                                dset.texture = cacheItem[0].texture
                                //gl.activeTexture(gl.TEXTURE0)
                                //BindImage(gl, uniform.video, dset.texture, uniform.textureMode, -1, {map: textureURL})
                              }else{
                                uniform.video = document.createElement('video')
                                uniform.video.muted = true
                                uniform.video.addEventListener('canplay', () =>{
                                  uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                                })
                                uniform.video.loop = true
                                if(!uniform.muted && !audioConsent) {
                                  audioConsent = true
                                  GenericPopup('play audio OK?', true, ()=>{
                                    uniform.video.muted = false
                                    uniform.video.currentTime = 0
                                    //uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.video.playbackSpeed
                                    uniform.video.play()
                                  })
                                }
                                uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                                uniform.video.oncanplay = async () => {
                                  uniform.video.play()
                                }
                                //gl.activeTexture(gl.TEXTURE0)
                                //BindImage(gl, uniform.video, dset.texture, uniform.textureMode, -1, {map: textureURL})
                                cache.textures.push({
                                  url: uniform.map,
                                  resource: uniform.video,
                                  texture: dset.texture
                                })
                                fetch(uniform.map).then(res=>res.blob()).then(data => {
                                  uniform.video.src = URL.createObjectURL(data)
                                })
                              }
                            }
                            BindImage(ctx, uniform.video,  uniform.refractionTexture, uniform.textureMode, renderer.t, uniform)
                          }
                        }
                        ctx.activeTexture(ctx.TEXTURE5)
                        ctx.uniform1i(uniform.locRefractionTexture, 5)
                        ctx.uniform1f(uniform.locRefractionTheta, uniform.theta)
                        
                        ctx.bindTexture(ctx.TEXTURE_2D, uniform.refractionTexture)
                        
                        ctx.uniform1f(uniform.locAngleOfRefraction,
                             uniform.angleOfRefraction)
                               
                        ctx.uniform1f(uniform.locRefractionOmitEquirectangular,
                             ( geometry.shapeType == 'rectangle' ||
                               geometry.shapeType == 'point light' ||
                               geometry.shapeType == 'sprite' ) ? 1.0 : 0.0)

                      break
                      case 'refraction2':
                        ctx.activeTexture(ctx.TEXTURE6)
                        if(uniform.canvasTexture){
                          if(typeof uniform.refraction2Texture == 'undefined'){
                            uniform.refraction2Texture = ctx.createTexture()
                          }
                          ctx.bindTexture(ctx.TEXTURE_2D, uniform.refraction2Texture)
                          BindImage(ctx, uniform.canvasTexture,  uniform.refraction2Texture, 'canvas', renderer.t, uniform)
                        }else{
                          var l
                          let suffix = typeof uniform.map != 'object' ? (l=uniform.map.split('.'))[l.length-1].toLowerCase() : ''
                          
                          if(suffix == 'mp4' || suffix == 'webm' || suffix == 'avi' ||
                             suffix == 'mkv' || suffix == 'ogv'){
                            uniform.textureMode = 'video'
                          }
                          if(suffix == 'jpg' || suffix == 'webp' || suffix == 'gif' ||
                             suffix == 'png' || suffix == 'bmp'){
                            uniform.textureMode = 'image'
                          }
                          if(uniform.omap != uniform.map) uniform.rebindTextures = true
                          if(uniform.textureMode == 'image' && uniform.rebindTextures){
                            uniform.rebindTextures = false
                            uniform.omap = uniform.map
                            if(cache.textures.filter(v=>v.url == uniform.map).length == 0 ||
                               !cache.textures.filter(v=>v.url == uniform.map)[0].resource?.width){
                              var image = new Image()
                              uniform.refraction2Texture = ctx.createTexture()
                              uniform.image = image
                              cache.textures.push({
                                url: uniform.map,
                                resource: image,
                                texture: uniform.refraction2Texture
                              })
                              image.onload = async () => {
                                ctx.activeTexture(ctx.TEXTURE6)
                                BindImage(ctx, uniform.image,
                                uniform.refraction2Texture, uniform.textureMode, renderer.t, uniform)
                              }
                              fetch(uniform.map).then(res=>res.blob()).then(data => {
                                image.src = URL.createObjectURL(data)
                              })
                              
                            }else{
                              console.log('resource found in cache. using it')
                              cacheItem = cache.textures.filter(v=>v.url == uniform.map)[0]
                              uniform.image = cacheItem.resource
                              uniform.refraction2Texture= ctx.createTexture() //cacheItem.texture
                              BindImage(ctx, uniform.image,
                                uniform.refraction2Texture, uniform.textureMode, renderer.t, uniform)
                            }
                          }
                          if(uniform.textureMode == 'video'){
                            if(uniform.rebindTextures){
                              uniform.rebindTextures = false
                              uniform.omap = uniform.map
                              if(uniform.involveCache && (cacheItem=cache.textures.filter(v=>v.url == dset.iURL)).length){
                                console.log('found video in cache... using it')
                                uniform.video = cacheItem[0].resource
                                //uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                                dset.texture = cacheItem[0].texture
                                //gl.activeTexture(gl.TEXTURE0)
                                //BindImage(gl, uniform.video, dset.texture, uniform.textureMode, -1, {map: textureURL})
                              }else{
                                uniform.video = document.createElement('video')
                                uniform.video.muted = true
                                uniform.video.addEventListener('canplay', () =>{
                                  uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                                })
                                uniform.video.loop = true
                                if(!uniform.muted && !audioConsent) {
                                  audioConsent = true
                                  GenericPopup('play audio OK?', true, ()=>{
                                    uniform.video.muted = false
                                    uniform.video.currentTime = 0
                                    //uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.video.playbackSpeed
                                    uniform.video.play()
                                  })
                                }
                                uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                                uniform.video.oncanplay = async () => {
                                  uniform.video.play()
                                }
                                //gl.activeTexture(gl.TEXTURE0)
                                //BindImage(gl, uniform.video, dset.texture, uniform.textureMode, -1, {map: textureURL})
                                cache.textures.push({
                                  url: uniform.map,
                                  resource: uniform.video,
                                  texture: dset.texture
                                })
                                fetch(uniform.map).then(res=>res.blob()).then(data => {
                                  uniform.video.src = URL.createObjectURL(data)
                                })
                              }
                            }
                            BindImage(ctx, uniform.video,  uniform.refraction2Texture, uniform.textureMode, renderer.t, uniform)
                          }
                        }
                        ctx.activeTexture(ctx.TEXTURE6)
                        
                        uniform.locRefractionOmitEquirectangular = 
                           ctx.getUniformLocation(dset.program, "refraction2OmitEquirectangular")
                        ctx.uniform1f(uniform.locRefractionOmitEquirectangular,
                                         uniform.omitEquirectangular ? 1 : 0)
                        
                        
                        ctx.uniform1i(uniform.locRefraction2Texture, 6)
                        ctx.uniform1f(uniform.locRefraction2Theta, uniform.theta)
                        
                        ctx.bindTexture(ctx.TEXTURE_2D, uniform.refraction2Texture)

                        uniform.locRefractionExponent = ctx.getUniformLocation(dset.program, 'refractionExponent2')
                        ctx.uniform1f(uniform.locRefractionExponent,
                                         uniform.refractionExponent)
                        
                        ctx.uniform1f(uniform.locAngleOfRefraction2,
                             uniform.angleOfRefraction)
                               
                        ctx.uniform1f(uniform.locRefraction2OmitEquirectangular,
                             ( geometry.shapeType == 'rectangle' ||
                               geometry.shapeType == 'point light' ||
                               geometry.shapeType == 'sprite' ) ? 1.0 : 0.0)

                        
                      break
                      case 'phong':
                        uniform.locPhongTheta = ctx.getUniformLocation(dset.program, 'phongTheta')
                        ctx.uniform1f(uniform.locPhongTheta, uniform.theta + Math.PI)
                        //ctx.uniform1f(uniform.locPhongFlatShading, uniform.theta + Math.PI)
                      break
                      case 'custom':
                        if(uniform.uniformName){
                          var ar = uniform.value
                          if(uniform.uniformName.indexOf('[0]') != -1){ // if uniform value is an array
                          //if(IsArray(ar)){
                            uniform.locCustomUniform =
                               ctx.getUniformLocation(dset.program, uniform.uniformName)
                            ctx[uniform.dataType](uniform.locCustomUniform, uniform.value)
                          }else{
                            uniform.locCustomUniform =
                               ctx.getUniformLocation(dset.program, uniform.uniformName)
                            ctx[uniform.dataType](uniform.locCustomUniform, ...uniform.value)
                          }
                        }
                      break
                    }
                  }
                }
              })
              
              ctx.activeTexture(ctx.TEXTURE0)
              var l
              let suffix = typeof geometry.map != 'object' ? (l=geometry.map.split('.'))[l.length-1].toLowerCase() : ''
              
              if(suffix == 'mp4' || suffix == 'webm' || suffix == 'avi' ||
                 suffix == 'mkv' || suffix == 'ogv'){
                geometry.textureMode = 'video'
              }
              if(suffix == 'jpg' || suffix == 'webp' || suffix == 'gif' ||
                 suffix == 'png' || suffix == 'bmp'){
                geometry.textureMode = 'image'
              }
              var l
              if(geometry.omap != geometry.map) geometry.rebindTextures = true
              switch(geometry.textureMode){
                case 'dataArray':
                  BindImage(ctx, dset.resource,  dset.texture, geometry.textureMode, renderer.t, geometry)
                break
                case 'video': 
                  if(geometry.rebindTextures){
                    geometry.rebindTextures = false
                    geometry.omap = geometry.map
                    if(geometry.involveCache && (cacheItem=cache.textures.filter(v=>v.url == dset.iURL)).length){
                      console.log('found video in cache... using it')
                      dset.resource = cacheItem[0].resource
                      //dset.resource.playbackRate = dset.resource.defaultPlaybackRate = geometry.playbackSpeed
                      dset.texture = cacheItem[0].texture
                      //gl.activeTexture(gl.TEXTURE0)
                      //BindImage(gl, dset.resource, dset.texture, geometry.textureMode, -1, {map: textureURL})
                    }else{
                      dset.resource = document.createElement('video')
                      dset.resource.muted = true
                      dset.resource.addEventListener('canplay', () =>{
                        dset.resource.playbackRate = dset.resource.defaultPlaybackRate = geometry.playbackSpeed
                      })
                      dset.resource.loop = true
                      if(!geometry.muted && !audioConsent) {
                        audioConsent = true
                        GenericPopup('play audio OK?', true, ()=>{
                          dset.resource.muted = false
                          dset.resource.currentTime = 0
                          //dset.resource.playbackRate = dset.resource.defaultPlaybackRate = dset.resource.playbackSpeed
                          dset.resource.play()
                        })
                      }
                      dset.resource.playbackRate = dset.resource.defaultPlaybackRate = geometry.playbackSpeed
                      dset.resource.oncanplay = async () => {
                        dset.resource.play()
                      }
                      //gl.activeTexture(gl.TEXTURE0)
                      //BindImage(gl, dset.resource, dset.texture, geometry.textureMode, -1, {map: textureURL})
                      cache.textures.push({
                        url: geometry.map,
                        resource: dset.resource,
                        texture: dset.texture
                      })
                      fetch(geometry.map).then(res=>res.blob()).then(data => {
                        dset.resource.src = URL.createObjectURL(data)
                      })
                    }
                  }
                  BindImage(ctx, dset.resource,  dset.texture, geometry.textureMode, renderer.t, geometry)
                break
                case 'canvas':
                  ctx.activeTexture(ctx.TEXTURE2)
                  BindImage(ctx, geometry.canvasTexture,  dset.texture, geometry.textureMode, renderer.t, geometry)
                break
                case 'image':
                  if(geometry.rebindTextures){
                    geometry.rebindTextures = false
                    geometry.omap = geometry.map
                    console.log('rebinding shape texture...')
                    if(cache.textures.filter(v=>v.url == geometry.map).length == 0 ||
                       !cache.textures.filter(v=>v.url == geometry.map)[0].resource?.width){
                      var image = new Image()
                      geometry.image = image
                      dset.texture = ctx.createTexture()
                      cache.textures.push({
                        url: geometry.map,
                        resource: image,
                        texture: dset.texture
                      })
                      image.onload = async () => {
                        ctx.activeTexture(ctx.TEXTURE0)
                        BindImage(ctx, image,
                          dset.texture, geometry.textureMode, renderer.t, geometry)
                      }
                      fetch(geometry.map).then(res=>res.blob()).then(data => {
                        image.src = URL.createObjectURL(data)
                      })
                    }else{
                      console.log('resource found in cache. using it')
                      cacheItem = cache.textures.filter(v=>v.url == geometry.map)[0]
                      geometry.image = cacheItem.resource
                      dset.texture = ctx.createTexture() //cacheItem.texture
                      ctx.activeTexture(ctx.TEXTURE0)
                      BindImage(ctx, geometry.image,
                        dset.texture, geometry.textureMode, renderer.t, geometry)
                    }
                  }
                break
              }

              if(typeof geometry.canvasTexture != 'undefined'){
                ctx.activeTexture(ctx.TEXTURE2)
                BindImage(ctx, geometry.canvasTexture, dset.supplementalTexture, 'canvas', renderer.t, geometry)
                ctx.uniform1i(dset.locSupplementalTexture, 2)
                ctx.uniform1f(dset.locSupplementalTextureMix, geometry.canvasTextureMix)
              }
              

              // other uniforms
              ctx.uniform1f(dset.locT,               renderer.t)
              ctx.uniform1f(dset.locIsParticle,      geometry.isParticle)
              ctx.uniform1f(dset.locIsLine,          geometry.isLine)
              ctx.uniform1f(dset.locPenumbraPass,    0)
              ctx.uniform1f(dset.locColorMix,        geometry.colorMix)
              ctx.uniform1f(dset.locIsSprite, geometry.isSprite ? 1.0 : 0.0)
              ctx.uniform1f(dset.locShapeArrayIsSprite, geometry.shapeArrayIsSprite ? 1.0 : 0.0)
              ctx.uniform1f(dset.locOverrideSpriteShapeArrayOrientation, geometry.overrideSpriteShapeArrayOrientation ? 1.0 : 0.0)
              ctx.uniform1f(dset.locIsLight,         geometry.isLight)
              
              ctx.uniform1f(dset.locCameraMode,      
                            renderer.cameraMode.toLowerCase() == 'fps' ? 1.0 : 0.0)
                            
              ctx.uniform1f(dset.locAlpha,           geometry.alpha)
              ctx.uniform3f(dset.locColor,           ...HexToRGB(geometry.color))
              ctx.uniform1f(dset.locAmbientLight,    ambLight / 8)
              ctx.uniform2f(dset.locResolution,      renderer.width, renderer.height)
              ctx.uniform3f(dset.locCamPos,          renderer.x, renderer.y, renderer.z)
              ctx.uniform3f(dset.locCamOri,          renderer.roll, renderer.pitch, renderer.yaw)
              ctx.uniform3f(dset.locGeoPos,          geometry.x + renderer.offsetX,
                                                     geometry.y + renderer.offsetY,
                                                     geometry.z + renderer.offsetZ)
              ctx.uniform3f(dset.locGeoOri,          geometry.roll, geometry.pitch, geometry.yaw)
              ctx.uniform1f(dset.locFov,             renderer.fov)
              ctx.uniform1f(dset.locEquirectangular, geometry.equirectangular ? 1.0 : 0.0)
              ctx.uniform1f(dset.locRenderNormals,   0)



              var tvertices
              var tnormals
              var tuvs
              var tnormalVecs
              var tflatShadingNormalVecs
              var toffsets
              if(geometry.isPartitioned){
                var px, py, pz
                if(renderer.cameraMode == 'fps'){
                  px = -renderer.x
                  py = -renderer.y
                  pz = -renderer.z
                }else{
                  var d = Math.hypot(renderer.x, renderer.y, renderer.z)
                  px = 0
                  py = 0
                  pz = -d
                  d = Math.hypot(py, pz)
                  p = Math.atan2(py, pz) + renderer.pitch
                  py = S(p) * d
                  pz = C(p) * d
                  d = Math.hypot(px, pz)
                  p = Math.atan2(px, pz) - renderer.yaw
                  px = S(p) * d
                  pz = C(p) * d
                }
                
                var ctX = geometry.partitions.ctX
                var ctY = geometry.partitions.ctY
                var ctZ = geometry.partitions.ctZ
                
                var ls = geometry.partitionRadius
                var verts = []
                var uvs = []
                var normalVecs = []
                var normals = []
                var offsets = []
                var flatShadingNormalVecs = []
                var tgvi
                var tgoi
                var tgui
                var tgnvi
                var tfsnvi
                var tgni
                geometry.partitions.parts.forEach((part, pIdx) => {
                  var cx = part.cx
                  var cy = part.cy
                  var cz = part.cz
                  if(Math.hypot(cx-px, cy-py, cz-pz) < ls){
                    for(var i = 0; i < part.vertices.length; i++)
                      verts.push(part.vertices[i])
                    for(var i = 0; i < part.offsets.length; i++)
                      offsets.push(part.offsets[i])
                    for(var i = 0; i < part.uvs.length; i++)
                      uvs.push(part.uvs[i])
                    for(var i = 0; i < part.normalVecs.length; i++)
                      normalVecs.push(part.normalVecs[i])
                    for(var i = 0; i < part.flatShadingNormalVecs.length; i++)
                      flatShadingNormalVecs.push(part.flatShadingNormalVecs[i])
                    if(geometry.showNormals)
                      for(var i = 0; i < part.normals.length; i++)
                        normals.push(part.normals[i])
                  }
                })
                tvertices = new Float32Array(verts)
                toffsets = new Float32Array(offsets)
                tuvs = new Float32Array(uvs)
                tnormalVecs= new Float32Array(normalVecs)
                tflatShadingNormalVecs = new Float32Array(flatShadingNormalVecs)
                if(geometry.showNormals)
                  tnormals = new Float32Array(normals)
                var tgvi = new Uint32Array( Array(tvertices.length/3|0).fill().map((v,i)=>i) )
                var tgoi = new Uint32Array( Array(toffsets.length/3|0).fill().map((v,i)=>i) )
                var tgui = new Uint32Array( Array(tuvs.length/2|0).fill().map((v,i)=>i) )
                var tgnvi = new Uint32Array( Array(tnormalVecs.length/3|0).fill().map((v,i)=>i) )
                var tfsnvi = new Uint32Array( Array(tflatShadingNormalVecs.length/3|0).fill().map((v,i)=>i) )
                
                if(geometry.showNormals)
                  var tgni = new Uint32Array( Array(tnormals.length/3|0).fill().map((v,i)=>i) )
              }else{
                tvertices = geometry.vertices
                toffsets = geometry.offsets
                tuvs = geometry.uvs
                tnormalVecs = geometry.normalVecs
                tflatShadingNormalVecs = geometry.flatShadingNormalVecs
                if(geometry.showNormals)
                  tnormals = geometry.normals
                tgvi = geometry.vIndices
                tgni = geometry.nIndices
                tgnvi = geometry.nVecIndices
                tfsnvi = geometry.fsnVecIndices
                tgui = geometry.uvIndices
                tgoi = geometry.oIndices
              }
              
              // dynamically resize UVs, if needed
              
              if(geometry.oScaleUVX != geometry.scaleUVX ||
                 geometry.oScaleUVY != geometry.scaleUVY){
                geometry.oScaleUVX = geometry.scaleUVX
                geometry.oScaleUVY = geometry.scaleUVY
                for(var i = 0; i < geometry.uvs.length; i+=2){
                  geometry.uvs[i+0] = geometry.oUvs[i+0] * geometry.scaleUVX
                  geometry.uvs[i+1] = geometry.oUvs[i+1] * geometry.scaleUVY
                }
              }

              // bind buffers
              ctx.bindBuffer(ctx.ARRAY_BUFFER, geometry.uv_buffer)
              ctx.bufferData(ctx.ARRAY_BUFFER, tuvs, ctx.STATIC_DRAW)
              ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, geometry.UV_Index_Buffer)
              ctx.bufferData(ctx.ELEMENT_ARRAY_BUFFER, tgui, ctx.STATIC_DRAW)
              ctx.vertexAttribPointer(dset.locUv , 2, ctx.FLOAT, false, 0, 0)
              ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, null)
              ctx.bindBuffer(ctx.ARRAY_BUFFER, null)


              //normals
              if(geometry?.normalVecs.length){
                ctx.bindBuffer(ctx.ARRAY_BUFFER, geometry.normalVec_buffer)
                ctx.bufferData(ctx.ARRAY_BUFFER, tnormalVecs, ctx.STATIC_DRAW)
                ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, geometry.NormalVec_Index_Buffer)
                ctx.bufferData(ctx.ELEMENT_ARRAY_BUFFER, tgnvi, ctx.STATIC_DRAW)
                ctx.bindBuffer(ctx.ARRAY_BUFFER, geometry.normalVec_buffer)
                ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, geometry.NormalVec_Index_Buffer)
                dset.locNormalVec= ctx.getAttribLocation(dset.program, "normalVec")
                ctx.vertexAttribPointer(dset.locNormalVec, 3, ctx.FLOAT, false, 0, 0)
                ctx.enableVertexAttribArray(dset.locNormalVec)

                ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, null)
                ctx.bindBuffer(ctx.ARRAY_BUFFER, null)
              }        
              
              //normals (for flat shading)
              
              if(geometry.flatShadingNormalVecs.length){
                ctx.bindBuffer(ctx.ARRAY_BUFFER, geometry.flatShadingNormalVec_buffer)
                ctx.bufferData(ctx.ARRAY_BUFFER, tflatShadingNormalVecs, ctx.STATIC_DRAW)
                ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, geometry.FlatShadingNormalVec_Index_Buffer)
                ctx.bufferData(ctx.ELEMENT_ARRAY_BUFFER, tfsnvi, ctx.STATIC_DRAW)
                ctx.bindBuffer(ctx.ARRAY_BUFFER, geometry.flatShadingNormalVec_buffer)
                ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, geometry.FlatShadingNormalVec_Index_Buffer)
                dset.locFlatShadingNormalVec= ctx.getAttribLocation(dset.program, "flatShadingNormalVec")
                ctx.vertexAttribPointer(dset.locFlatShadingNormalVec, 3, ctx.FLOAT, false, 0, 0)
                ctx.enableVertexAttribArray(dset.locFlatShadingNormalVec)

                ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, null)
                ctx.bindBuffer(ctx.ARRAY_BUFFER, null)
              }

              // vertices
              
              if(geometry?.vertices?.length && tvertices.length){
                ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, geometry.Vertex_Index_Buffer)
                ctx.bufferData(ctx.ELEMENT_ARRAY_BUFFER, tgvi, ctx.STATIC_DRAW)
                ctx.bindBuffer(ctx.ARRAY_BUFFER, geometry.vertex_buffer)
                ctx.bufferData(ctx.ARRAY_BUFFER, tvertices, ctx.STATIC_DRAW)
                dset.locPosition = ctx.getAttribLocation(dset.program, "position")
                ctx.vertexAttribPointer(dset.locPosition, 3, ctx.FLOAT, false, 0, 0)
                ctx.enableVertexAttribArray(dset.locPosition)

                // offsets
                ctx.bindBuffer(ctx.ARRAY_BUFFER, geometry.offset_buffer)
                ctx.bufferData(ctx.ARRAY_BUFFER, toffsets, ctx.STATIC_DRAW)
                ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, geometry.Offset_Index_Buffer)
                ctx.bufferData(ctx.ELEMENT_ARRAY_BUFFER, tgoi, ctx.STATIC_DRAW)
                dset.locOffset = ctx.getAttribLocation(dset.program, "offset")
                ctx.vertexAttribPointer(dset.locOffset, 3, ctx.FLOAT, false, 0, 0)
                ctx.enableVertexAttribArray(dset.locOffset)
                
                ctx.drawElements(geometry.wireframe ? ctx.LINE_STRIP :
                                    ctx.TRIANGLES,
                                  tvertices.length/3|0,
                                  ctx.UNSIGNED_INT,0)
                ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, null)
                ctx.bindBuffer(ctx.ARRAY_BUFFER, null)

              }

              // normals lines drawn, optionally
              ctx.uniform1f(dset.locRenderNormals, geometry.showNormals ? 1 : 0)
              if(geometry.showNormals && geometry?.normals?.length){
                ctx.bindBuffer(ctx.ARRAY_BUFFER, geometry.normal_buffer)
                ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, geometry.Normal_Index_Buffer)
                ctx.bufferData(ctx.ELEMENT_ARRAY_BUFFER, tgni, ctx.STATIC_DRAW)
                dset.locNormal = ctx.getAttribLocation(dset.program, "normal")
                ctx.vertexAttribPointer(dset.locNormal, 3, ctx.FLOAT, false, 0, 0)
                ctx.bindBuffer(ctx.ARRAY_BUFFER, geometry.normal_buffer)
                ctx.bufferData(ctx.ARRAY_BUFFER, tnormals, ctx.STATIC_DRAW)
                ctx.enableVertexAttribArray(dset.locNormal)
                ctx.drawElements(ctx.LINES, tnormals.length/3|0, ctx.UNSIGNED_INT,0)
                ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, null)
                ctx.bindBuffer(ctx.ARRAY_BUFFER, null)
              }
            }
          }
        }
      }
    }
  }
  renderer['Draw'] = Draw

  BasicShader(renderer, [
    {uniform: {type: 'phong', value: 0} }
  ] ).then(res => {
    renderer.nullShader = res
  })
        
  renderer.alphaShader = await BasicShader(renderer, [] )
  
  window.addEventListener('mousemove', e => {
    var rect = renderer.c.getBoundingClientRect()
    renderer.mouseX = (e.pageX-rect.left) / renderer.c.clientWidth * renderer.width
    renderer.mouseY = (e.pageY-rect.top) / renderer.c.clientHeight * renderer.height
  })
  window.addEventListener('mousedown', e => {
    renderer.mouseButton = e.buttons
  })
  window.addEventListener('mouseup', e => {
    renderer.mouseButton = -1
  })
  
  return renderer
}

const ResizeRenderer = (renderer, width, height) => {
  renderer.width = width
  renderer.height = height
  renderer.c.width = width
  renderer.c.height = height
  renderer.rsz()
  switch(renderer.context.mode){
    case '2d':
    break
    default:
      renderer.ctx.viewport(0, 0, renderer.c.width, renderer.c.height)
    break
  }
}

const DestroyRenderer = (renderer) => {
  renderer.c.remove()
  renderer.active = false
}

const DestroyShape = shape => {
  switch(shape.shapeType){
    case 'point light':
      shape.renderer.pointLights=shape.renderer.pointLights.filter((v,i)=>i!=shape.pointLightID)
      shape.renderer.pointLights.map((v, i) => v.pointLightID = i)
    break
    default:
    break
  }
}

const ProcessOBJData = (data, vInd, nInd, uInd, fInd, ret) => {
  var a, X, Y, Z
  data.split("\n").forEach(line => {
    var lineParts = line.split(' ')
    var lineType = lineParts[0]
    switch(lineType){
      case 'v':
        lineParts.shift()
        vInd.push(lineParts.map(v=>+v))
      break
      case 'vt':
        lineParts.shift()
        uInd.push(lineParts.map(v=>+v))
      break
      case 'vn':
        lineParts.shift()
        nInd.push(lineParts.map(v=>+v))
      break
      case 'f':
        lineParts.shift()
        fInd.push(lineParts.map(v=>v))
      break
    }
  })
  fInd.map(face => {
    var v = [], u = [], n = []
    var vidx, uidx, nidx
    var useUVs = false, useNormals = false
    face.map(vertex => {
      var vertexParts = vertex.split('/')
      switch(vertexParts.length){
        case 1: // only verts
          vidx = vertexParts[0]
          v.push(vInd[vidx-1])
        break
        case 2: // verts, uvs
          vidx = vertexParts[0]
          uidx = vertexParts[1]
          v.push(vInd[vidx-1])
          u.push(uInd[uidx-1])
          useUVs = true
        break
        case 3: // verts, uvs, normals
          vidx = vertexParts[0]
          uidx = vertexParts[1]
          nidx = vertexParts[2]
          v.push(vInd[vidx-1])
          u.push(uInd[uidx-1])
          n.push(nInd[nidx-1])
          useNormals = true
        break
      }
    })
    if(typeof v[0] != 'undefined'){
      var X1 = v[0][0]
      var Y1 = v[0][1]
      var Z1 = v[0][2]
      var X2 = v[1][0]
      var Y2 = v[1][1]
      var Z2 = v[1][2]
      var X3 = v[2][0]
      var Y3 = v[2][1]
      var Z3 = v[2][2]
      if(useNormals){
        var NX1 = n[0][0]
        var NY1 = n[0][1]
        var NZ1 = n[0][2]
        var NX2 = n[1][0]
        var NY2 = n[1][1]
        var NZ2 = n[1][2]
        var NX3 = n[2][0]
        var NY3 = n[2][1]
        var NZ3 = n[2][2]
      }
      if(v.length == 4){
        var X4 = v[3][0]
        var Y4 = v[3][1]
        var Z4 = v[3][2]
        if(useNormals){
          var NX4 = n[3][0]
          var NY4 = n[3][1]
          var NZ4 = n[3][2]
        }
      }
    }
      
    switch(v.length) {
      case 3:
        a = []
        n.map((q, j) => {
          a.push(
           [X1,Y1,Z1, X1+NX1, Y1+NY1, Z1+NZ1],
           [X2,Y2,Z2, X2+NX2, Y2+NY2, Z2+NZ2],
           [X3,Y3,Z3, X3+NX3, Y3+NY3, Z3+NZ3])
        })
        n = a
        ret.vertices.push(...v[0], ...v[1], ...v[2])
        if(u.length && typeof u[0] != 'undefined')
          ret.uvs.push( ...u[0], ...u[1], ...u[2])
        if(n.length && typeof n[0] != 'undefined')
          ret.normals.push(...n[0], ...n[1], ...n[2])
      break
      case 4: // split quad
        a = []
        n.map((q, j) => {
          a.push(
           [X1,Y1,Z1, X1+NX1, Y1+NY1, Z1+NZ1],
           [X2,Y2,Z2, X2+NX2, Y2+NY2, Z2+NZ2],
           [X3,Y3,Z3, X3+NX3, Y3+NY3, Z3+NZ3],
           [X4,Y4,Z4, X4+NX4, Y4+NY4, Z4+NZ4])
        })
        n = a
        ret.vertices.push(
                        ...v[0], ...v[1], ...v[2],
                        ...v[2], ...v[3], ...v[0])
        if(u.length && typeof u[0] != 'undefined')
                      ret.uvs.push(
                        ...u[0], ...u[1], ...u[2],
                        ...u[2], ...u[3], ...u[0])
        if(n.length && typeof n[0] != 'undefined')
                      ret.normals.push(
                        ...n[0], ...n[1], ...n[2],
                        ...n[2], ...n[3], ...n[0])
      break
    }
    //var l = ret.normals.length - 7
    //var nvx = ret.normals[l+3] - ret.normals[l+0]
    //var nvy = ret.normals[l+4] - ret.normals[l+1]
    //var nvz = ret.normals[l+5] - ret.normals[l+2]
    //ret.normalVecs.push()
  })
}

const OBJFinishing = (ret, tx=0, ty=0, tz=0, rl=0, pt=0, yw=0) => {
  var a, X, Y, Z
  for(var i = 0; i<ret.uvs.length; i+=2){
    ret.uvs[i+1] = 1-ret.uvs[i+1]
  }
  for(var i = 0; i<ret.normals.length; i+=3){
    ret.normals[i+1] = ret.normals[i+1]
  }
  for(var i = 0; i<ret.vertices.length; i+=3){
    X = ret.vertices[i+0]
    Y = ret.vertices[i+1]
    Z = ret.vertices[i+2]
    var ar = [X,Y,Z]
    ar = R_pyr(...ar, {roll:rl, pitch:pt, yaw:yw})
    ret.vertices[i+0] = ar[0]
    ret.vertices[i+1] = ar[1]
    ret.vertices[i+2] = ar[2]

    for(var m = 2; m--;){
      var l = m ? i*2 : i*2+3
      X = ret.normals[l+0]
      Y = ret.normals[l+1]
      Z = ret.normals[l+2]
      var ar = [X,Y,Z]
      ar = R_pyr(...ar, {roll:rl, pitch:pt, yaw:yw})
      ret.normals[l+0] = ar[0]
      ret.normals[l+1] = ar[1]
      ret.normals[l+2] = ar[2]
    }
  }
}

const LoadOBJ = async (url, scale, tx, ty, tz, rl, pt, yw, recenter=false, involveCache=true) => {
  var ret = { vertices: [], normals: [], uvs: []}
  
  var a, X, Y, Z
  if(involveCache && (cacheItem = cache.objFiles.filter(v=>v.url == url)).length){
    ret = cacheItem[0].ret
    return ret
  }else{
    var vInd = []
    var nInd = []
    var uInd = []
    var fInd = [] 
    if(url.toLowerCase().substr(url.length-4) == '.zip'){
      var brk = 'PK'
      await fetch(url).then(res=>res.blob()).then(async data => {
        ;await (new zip.ZipReader(await new zip.BlobReader(data))).getEntries()
        .then( async res => {
          var el = await res[0].getData(new zip.BlobWriter())
          await el.text().then(data=>{
            var ct = 0
            brk = data.substr(0,2)
            do{ ct++ }while(brk=='PK');
            ProcessOBJData(data, vInd, nInd, uInd, fInd, ret)
            brk = true
          })
        })
        var ct=0
        do{ ct++ }while(brk=='PK');
        OBJFinishing(ret, tx, ty, tz, rl, pt, yw)
      })
      return ret
    }else{
      await fetch(url).then(res=>res.text()).then(data => {
        ProcessOBJData(data, vInd, nInd, uInd, fInd, ret)
      })
      cache.objFiles = [...structuredClone(cache.objFiles), {url, ret}]
      OBJFinishing(ret, tx, ty, tz, rl, pt, yw)
      return ret
    }
  }
}

const Q = (X, Y, Z, c, AR=700) => [c.width/2+X/Z*AR, c.height/2+Y/Z*AR]

const R = (X,Y,Z, cam, m=false) => {
  var M = Math, p, d
  var H=M.hypot, A=M.atan2
  var Rl = cam.roll, Pt = cam.pitch, Yw = cam.yaw
  X = S(p=A(X,Y)+Rl)*(d=H(X,Y))
  Y = C(p)*d
  X = S(p=A(X,Z)+Yw)*(d=H(X,Z))
  Z = C(p)*d
  Y = S(p=A(Y,Z)+Pt)*(d=H(Y,Z))
  Z = C(p)*d
  if(m){
    var oX = cam.x, oY = cam.y, oZ = cam.z
    X += oX
    Y += oY
    Z += oZ
  }
  return [X, Y, Z]
}

const R_ypr = (X,Y,Z, cam, m=false) => {
  var M = Math, p, d
  var H=M.hypot, A=M.atan2
  var Rl = cam.roll, Pt = cam.pitch, Yw = cam.yaw
  X = S(p=A(X,Z)+Yw)*(d=H(X,Z))
  Z = C(p)*d
  Y = S(p=A(Y,Z)+Pt)*(d=H(Y,Z))
  Z = C(p)*d
  X = S(p=A(X,Y)+Rl)*(d=H(X,Y))
  Y = C(p)*d
  if(m){
    var oX = cam.x, oY = cam.y, oZ = cam.z
    X += oX
    Y += oY
    Z += oZ
  }
  return [X, Y, Z]
}

const R_pyr = (X,Y,Z, cam, m=false) => {
  var M = Math, p, d
  var H=M.hypot, A=M.atan2
  var Rl = cam.roll, Pt = cam.pitch, Yw = cam.yaw
  Y = S(p=A(Y,Z)+Pt)*(d=H(Y,Z))
  Z = C(p)*d
  X = S(p=A(X,Z)+Yw)*(d=H(X,Z))
  Z = C(p)*d
  X = S(p=A(X,Y)+Rl)*(d=H(X,Y))
  Y = C(p)*d
  if(m){
    var oX = cam.x, oY = cam.y, oZ = cam.z
    X += oX
    Y += oY
    Z += oZ
  }
  return [X, Y, Z]
}

const R_rpy = (X,Y,Z, cam, m=false) => {
  var M = Math, p, d
  var H=M.hypot, A=M.atan2
  var Rl = cam.roll, Pt = cam.pitch, Yw = cam.yaw
  X = S(p=A(X,Y)+Rl)*(d=H(X,Y))
  Y = C(p)*d
  Y = S(p=A(Y,Z)+Pt)*(d=H(Y,Z))
  Z = C(p)*d
  X = S(p=A(X,Z)+Yw)*(d=H(X,Z))
  Z = C(p)*d
  if(m){
    var oX = cam.x, oY = cam.y, oZ = cam.z
    X += oX
    Y += oY
    Z += oZ
  }
  return [X, Y, Z]
}

const R_ryp = (X,Y,Z, cam, m=false) => {
  var M = Math, p, d
  var H=M.hypot, A=M.atan2
  var Rl = cam.roll, Pt = cam.pitch, Yw = cam.yaw
  X = S(p=A(X,Y)+Rl)*(d=H(X,Y))
  Y = C(p)*d
  X = S(p=A(X,Z)+Yw)*(d=H(X,Z))
  Z = C(p)*d
  Y = S(p=A(Y,Z)+Pt)*(d=H(Y,Z))
  Z = C(p)*d
  if(m){
    var oX = cam.x, oY = cam.y, oZ = cam.z
    X += oX
    Y += oY
    Z += oZ
  }
  return [X, Y, Z]
}


// load anim frames from zip, expects any file name(s)
// returns object w/ .geometries, .loaded [true/false], .curFrame [0],
const LoadAnimationFromZip = (renderer, options, shader) => {
  var frames = [], baseName = options.name
  var ret = {loaded: false, curFrame: 0, geometries: [], dir: 1}
  fetch(options.url).then(res=>res.blob()).then(data => {
    ;(new zip.ZipReader(new zip.BlobReader(data))).getEntries()
    .then(res => {
      var tct = res.length
      frames = Array(tct).fill().map(v=>({data: {}}))
      res.forEach(async (file, i) => {
        (await file.getData(await (new zip.BlobWriter()))).text().then(data=>{
          var ct = 0
          
          do{ ct++ }while(data.substr(0,2)=='PK');
          if(options.shapeType == 'custom shape' ||
             options.shapeType == 'lines') data = JSON.parse(data)
          frames[i].data = data
          if(i==tct-1) {
            ret.loaded = true
            var zipWriter = new zip.ZipWriter(new zip.BlobWriter())
            frames.forEach((frame, idx) => {
              var ct = (''+(idx+1)).padStart(4, '0')
              if(!(idx%1) && ((options.shapeType != 'lines' && 
                               options.shapeType != 'custom shape') ||
                              typeof frame.data.vertices != 'undefined'
                              && frame.data.vertices.length)){
                options.geometryData = frame.data
                options.name = `${baseName?baseName+'_':''}frame${ct}.json`
                options.isFromZip = true
                LoadGeometry(renderer, options).then(async (geo) => {
                  geo.normalVecs = []
                  for(var i = 0; i < geo.normals.length; i+=6){
                    var nx = geo.normals[i+3] - geo.normals[i+0]
                    var ny = geo.normals[i+4] - geo.normals[i+1]
                    var nz = geo.normals[i+5] - geo.normals[i+2]
                    geo.normalVecs.push(nx, ny, nz)
                  }
                  geo.normalVecs = new Float32Array(geo.normalVecs)
                  ret.geometries[idx/1|0] = geo
                  await shader.ConnectGeometry(geo)
                  var vertices              = []
                  var normals               = []
                  var normalVecs            = []
                  var flatShadingNormalVecs = []
                  var uvs                   = []
                  for(var i = 0; i < geo.vertices.length; i++)
                    vertices.push(Math.round(geo.vertices[i]*1e3)/1e3)
                  for(var i = 0; i < geo.uvs.length; i++)
                    uvs.push(Math.round(geo.uvs[i]*1e3)/1e3)
                  for(var i = 0; i < geo.normals.length; i+=3){
                    normals.push(Math.round(geo.normals[i+0]*1e3)/1e3)
                    normals.push(Math.round(geo.normals[i+1]*1e3)/1e3)
                    normals.push(Math.round(geo.normals[i+2]*1e3)/1e3)
                  }
                  for(var i = 0; i < geo.normalVecs.length; i++)
                    normalVecs.push(Math.round(geo.normalVecs[i]*1e3)/1e3)
                  for(var i = 0; i < geo.flatShadingNormalVecs.length; i++)
                    flatShadingNormalVecs.push(Math.round(geo.flatShadingNormalVecs[i]*1e3)/1e3)
                  var object = { vertices, uvs, normals, normalVecs, flatShadingNormalVecs }
                  var textReader = new zip.TextReader(JSON.stringify(object))
                  var ct = (''+(idx+1)).padStart(4, '0')
                  zipWriter.add(`frame_${ct}.json`, textReader)
                  if(idx == tct-1 && !!options.downloadShape){
                    await DownloadFile(await zipWriter.close(), 'animation.zip')
                  }
                })
              }
            })
          }
        })
      })
    })
  })
  return ret
}

const DrawAnimation = (renderer, animation, options) => {
  var t = renderer.frameCount
  var x = 0, y = 0, z = 0
  var roll = 0, pitch = 0, yaw = 0
  var speed    = 1
  var loopMode = 'reverse'
  var animationSpeed = (1/speed) | 0

  if(typeof options != 'undefined'){
    Object.keys(options).forEach((key, idx) =>{
      switch(key.toLowerCase()){
        case 'x':     x           = +options[key]; break
        case 'y':     y           = +options[key]; break
        case 'z':     z           = +options[key]; break
        case 'roll':  roll        = +options[key]; break
        case 'pitch': pitch       = +options[key]; break
        case 'yaw':   yaw         = +options[key]; break
        case 'loopmode': loopMode = options[key]; break
        case 'animationspeed': animationSpeed = (1/(+options[key]))|0; break
      }
    })
  }

  if(typeof animation != 'undefined' && animation.loaded &&
     animation.geometries.length){
    if(animationSpeed && !(t%animationSpeed))
    animation.curFrame += animation.dir
    if(animation.curFrame >= animation.geometries.length-(loopMode=='cycle'?0:1)){
      switch(loopMode){
        case 'cycle':
          animation.curFrame = 0
        break
        case 'reverse':
          animation.dir = -1
        break
        default:
          animation.dir = -1
        break
      }
    }
    if(animation.curFrame < 1){
      switch(loopMode){
        case 'reverse':
          animation.dir = 1
        break
        default:
          animation.dir = 1
        break
      }
    }
    var shape = animation.geometries[animation.curFrame]
    if(typeof shape != 'undefined' &&
       typeof shape.vertices != 'undefined' &&
       shape.vertices.length){
      shape.x = x
      shape.y = y
      shape.z = z
      shape.roll  = roll
      shape.pitch = pitch
      shape.yaw   = yaw
      renderer.Draw(shape)
    }
  }
}
  

const GeoToOBJ = geo => {
  
  var ret = ''
  var vertices    = []
  var uvs         = []
  var normals     = []
  var faceVerts   = []
  var faceNormals = []
  var faceUVs     = []
  
  if(geo?.vertices) {
    vertices = geo.vertices
    var ct = 0, a = [], b = []
    for(var i = 0; i < vertices.length; i += 3) {
      var x = -Math.round(vertices[i+0]*1e4)/1e4
      var y = Math.round(vertices[i+1]*1e4)/1e4
      var z = Math.round(vertices[i+2]*1e4)/1e4
      ret += `v ${x} ${y} ${z}\n`
      a.push(i/3)
      //b.push([x,y,z])
      if(++ct == 3){
        ct = 0
        faceVerts.push(a)
        a = []
      }
    }
  }
  /*
  if(geo.averageNormals) {
    AverageNormals(vertices, normals, geo.shapeType)
    var tn = []
    for(var i = 0; i < normals.length; i+=6){
      tn.push(normals[i+3]-normals[i+0],
              normals[i+4]-normals[i+1],
              normals[i+5]-normals[i+2],)
    }
    normals = tn
  }
  */
  if(geo?.normalVecs) {
    if(geo?.flatShading && geo?.flatShadingNormalVecs){
      if(geo?.flatShadingNormalVecs) {
        normals = geo.flatShadingNormalVecs
        //var ct = 0, a = []
        var l = geo.resolved ? 1: -1
        for(var i = 0; i < normals.length; i += 3) {
          var nx = Math.round(normals[i+0]*1e4)/1e4 * l
          var ny = -Math.round(normals[i+1]*1e4)/1e4 * l
          var nz = -Math.round(normals[i+2]*1e4)/1e4 * l
          //var x = geo.vertices[i+0]
          //var y = geo.vertices[i+1]
          //var z = geo.vertices[i+2]
          //if(Math.hypot(nx+x,ny+y,nz+z) > Math.hypot(x,y,z)){
          //  nx *= -1
          //  ny *= -1
          //  nz *= -1
          //}
          ret += `vn ${nx} ${ny} ${nz}\n`
          //a.push(i/3)
          //if(++ct == 3){
          //  ct = 0
          //  faceNormals.push(a)
          //  a = []
          //}
        }
      }
    } else {
      normals = geo.normalVecs
      //var ct = 0, a = []
      var l = geo.resolved ? 1: -1
      for(var i = 0; i < normals.length; i += 3) {
        var nx = Math.round(normals[i+0]*1e4)/1e4 * l
        var ny = -Math.round(normals[i+1]*1e4)/1e4 * l
        var nz = -Math.round(normals[i+2]*1e4)/1e4 * l
        //var x = geo.vertices[i+0]
        //var y = geo.vertices[i+1]
        //var z = geo.vertices[i+2]
        //if(Math.hypot(nx+x,ny+y,nz+z) > Math.hypot(x,y,z)){
        //  nx *= -1
        //  ny *= -1
        //  nz *= -1
        //}
        ret += `vn ${nx} ${ny} ${nz}\n`
        //a.push(i/3)
        //if(++ct == 3){
        //  ct = 0
        //  faceNormals.push(a)
        //  a = []
        //}
      }
    }
  }
  if(geo?.uvs) {
    uvs = geo.uvs
    //var ct = 0, a = []
    for(var i = 0; i < uvs.length; i += 2) {
      var uvx = Math.round(uvs[i+0]*1e4)/1e4
      var uvy = Math.round(uvs[i+1]*1e4)/1e4
      ret += `vt ${uvx} ${uvy}\n`
      //a.push(i/2)
      //if(++ct == 2){
      //  ct = 0
      //  faceUVs.push(a)
      //  a = []
      //}
    }
  }
  var faces = []
  faceVerts.forEach((face, fidx) => {
    var l = fidx/1|0
    var v1 = l * 3 + 1
    var v2 = l * 3 + 2
    var v3 = l * 3 + 3
    var u1 = l * 2 + 1
    var u2 = l * 2 + 2
    var u3 = l * 2 + 3
    var n1 = l * 3 + 1
    var n2 = l * 3 + 2
    var n3 = l * 3 + 3
    ret += `f ${v1}/${u1}/${n1} ${v2}/${u2}/${n2} ${v3}/${u3}/${n3}\n`
  })
  
  return ret
}

const DownloadAsOBJ = geo => {
  console.log(`downloading '${geo.name? geo.name : geo.shapeType}' as OBJ file`)
  var link      = document.createElement('a')
  link.href     = 'data:text/plain;charset=utf-8,' + encodeURIComponent(GeoToOBJ(geo))
  link.download = (geo.name ? geo.name : geo.shapeType) + '.obj'
  link.click()  
}

const DownloadCustomShape = geo => {
  if(geo.preComputeNormalAssocs){
    console.log('downloading custom shape, detected preComputeNormalAssocs')
    var normalAssocs = []
  }
  var vertices              = []
  var normals               = []
  var normalVecs            = []
  var flatShadingNormalVecs = []
  var uvs                   = []
  var oCamX                 = ''
  var oCamY                 = ''
  var oCamZ                 = ''
  var oCamRoll              = ''
  var oCamPitch             = ''
  var oCamYaw               = ''
  var stride                = ''
  var vstate                = []
  var fsnvstate             = []
  var nvstate               = []
  var nstate                = []
  var shapeData             = []
  for(var i = 0; i< geo.vertices.length; i++)
    vertices.push(Math.round(geo.vertices[i]*1e3)/1e3)

  if(geo.equirectangular){
    var d, p, p1, p2, hvx, hvy, hvz
    for(var i = 0; i< geo.vertices.length; i+=3){
      hvx = geo.vertices[i+0]
      hvy = geo.vertices[i+1]
      hvz = geo.vertices[i+2]
      d   = Math.hypot(hvx, hvy, hvz) + .0001
      p   = Math.atan2(hvx, hvz)
      for(var m = 0; m < (i%9)/3|0; m++){
        var test = uvs[(i/3|0)*2-(2+m*2)] * 2 * Math.PI
        if(Math.abs(test - p) > Math.PI) {
          p += (p < test ? 1 : -1) * Math.PI*2
        }
      }
      p1  = p / Math.PI / 2
      p2  = Math.acos(hvy / d) / Math.PI
      p1 = Math.round(p1*1e3)/1e3
      p2 = Math.round(p2*1e3)/1e3
      uvs.push(p1, p2)
    }
  } else {
    for(var i = 0; i< geo.uvs.length; i++)
      uvs.push(Math.round(geo.uvs[i]*1e3)/1e3)
  }

  for(var i = 0; i< geo.normals.length; i++)
    normals.push(Math.round(geo.normals[i]*1e3)/1e3)

  for(var i = 0; i< geo.normalVecs.length; i++)
    normalVecs.push(Math.round(geo.normalVecs[i]*1e3)/1e3)

  for(var i = 0; i< geo.flatShadingNormalVecs.length; i++)
    flatShadingNormalVecs.push(Math.round(geo.flatShadingNormalVecs[i]*1e3)/1e3)

  if(geo.preComputeNormalAssocs){
    for(var i = 0; i< geo.normalAssocs.length; i++)
      normalAssocs.push(geo.normalAssocs[i])
  }

  if(geo.isShapeArray){
    shapeData = geo.shapeData
    if(geo?.stride){
      stride = geo.stride
    }
    if(geo?.vstate){
      geo.vstate.map(v => {
        vstate.push(Math.round(v*1e3) / 1e3)
      })
    }
    if(geo?.nstate){
      geo.nstate.map(v => {
        nstate.push(Math.round(v*1e3) / 1e3)
      })
    }
    if(geo?.nvstate){
      geo.nvstate.map(v => {
        nvstate.push(Math.round(v*1e3) / 1e3)
      })
    }
    if(geo?.fsnvstate){
      geo.fsnvstate.map(v => {
        fsnvstate.push(Math.round(v*1e3) / 1e3)
      })
    }
    if(geo.preComputeNormalAssocs){
      var object = {
        vertices, uvs, normals, 
        normalVecs, normalAssocs, flatShadingNormalVecs,
        shapeData, vstate, nstate, nvstate, stride
        }
    }else{
      var object = {
        vertices, uvs, normals, normalVecs,
        flatShadingNormalVecs, stride,
        shapeData, vstate, nstate, nvstate
      }
    }
    console.log('export object', object)
  }else{
    if(geo.preComputeNormalAssocs){
      var object = { vertices, uvs, normals, normalVecs, normalAssocs, flatShadingNormalVecs}
    }else{
      var object = { vertices, uvs, normals, normalVecs, flatShadingNormalVecs}
    }
  }
  

  var link      = document.createElement('a')
  link.href     = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(object))
  if(!geo.name) geo.name == 'downloadedShape'
  link.download = (geo.name ? geo.name : geo.shapeType) + '.json'
  link.click()
}

const DownloadFile = (blob, name='downloaded_file') => {

  var link      = document.createElement('a')
  link.href     = window.URL.createObjectURL(blob)
  link.download = name
  link.click()
  window.URL.revokeObjectURL(blob)
}

const LoadGeometry = async (renderer, geoOptions) => {

  var objX, objY, objZ, objRoll, objPitch, objYaw
  var vertex_buffer, Vertex_Index_Buffer
  var offset_buffer, Offset_Index_Buffer
  var normal_buffer, Normal_Index_Buffer, video
  var flatShadingNormalVec_buffer, FlatShadingNormalVec_Index_Buffer
  var normalVec_buffer, NormalVec_Index_Buffer
  var uv_buffer, UV_Index_Buffer, name, shapeType
  var vIndices, nIndices, nVecIndices, fsnVecIndices, uvIndices, oIndices
  var canvasTexture, canvasTextureMix, showBounding
  var boundingColor, normalAssocs
  const gl = renderer.gl
  var shape, exportShape = false, downloadShape = false
  var exportAsOBJ = false, downloadAsOBJ = false
  
  // geo defaults
  var x = 0, y = 0, z = 0
  var flipX = false, flipY = false, flipZ = false
  var roll = 0, pitch = 0, yaw = 0
  var scaleX=1, scaleY=1, scaleZ=1
  var scaleUVX  = 1, scaleUVY  = 1
  var offsetUVX = 0, offsetUVY = 0
  var offsetX = 0, offsetY = 0, offsetZ = 0
  var rebindTextures           = false
  var rows             = 16
  var cols             = 40
               // must remain "16, 40" to trigger default quick torus/cylinder
  
  var url                      = ''
  var name                     = ''
  var size                     = 1
  var isPartitioned            = false
  var partitionSize            = 1e5
  var partitionRadius          = 0
  var averageNormals           = false
  var subs                     = 0
  var sphereize                = 0
  var cullFace                 = ''
  var color                    = 0x333333
  var colorMix                 = .1
  var closePath                = false
  var resolved                 = false // loaded from stock files
  var equirectangular          = -1
  var rotationMode             = 0
  var equirectangularHeightmap = -1
  var preComputeNormalAssocs   = false
  var flipNormals              = false
  var showNormals              = false
  var syncNormals              = false
  var map                      = ''
  var omap                     = ''
  var glow                     = false
  var glowColor                = 0xffffff
  var glowAlpha                = .25
  var glowIncludeShape         = false
  var glowRadius               = 1
  var glowResolution           = 1
  var glowRenderTarget         = renderer
  var isFromZip                = false
  var heightMap                = ''
  var heightMapIntensity       = 1
  var maxHeightmap             = 6e6
  var heightMapIsCanvas        = false
  var canvasTextureMix         = -1
  var muted                    = true
  var boundingColor            = 0x88ff22
  var showBounding             = false
  var isShapeArray             = false
  var isSprite                 = 0.0
  var shapeArrayIsSprite       = false
  var overrideSpriteShapeArrayOrientation = false
  var isLight                  = 0.0
  var isParticle               = 0.0
  var isLine                   = 0.0
  var wireframe                = false
  var penumbra                 = 0.0
  var playbackSpeed            = 1.0
  var involveCache             = true
  var textureMode              = 'image'
  var showSource               = false
  var disableDepthTest         = false
  var mapIsDataArray           = false
  var dataArrayWidth           = 512
  var dataArrayHeight          = 512
  var dataArrayFormat          = gl.RGBA
  var heightmapIsDataArray     = false
  var heightmapDataArrayWidth  = 512
  var heightmapDataArrayHeight = 512
  var heightmapDataArrayFormat = gl.RGBA
  var lum                      = 1
  var alpha                    = 1
  var oScaleUVX                = 1
  var oScaleUVY                = 1
  var geometryData             = []  // for dynamic shape
  var texCoords                = []  // for dynamic shape
  
  var geometry = {}
  
  
  // must precede
  Object.keys(geoOptions).forEach((key, idx) => {
    switch(key.toLowerCase()){
      case 'showsource':
        showSource = !!geoOptions[key]; break
    }
  })
  Object.keys(geoOptions).forEach((key, idx) => {
    switch(key.toLowerCase()){
      case 'x'               : x = geoOptions[key]; break
      case 'y'               : y = geoOptions[key]; break
      case 'z'               : z = geoOptions[key]; break
      case 'roll'            : roll = geoOptions[key]; break
      case 'pitch'           : pitch = geoOptions[key]; break
      case 'yaw'             : yaw = geoOptions[key]; break
      case 'shapetype'       :
        shapeType = geoOptions[key].toLowerCase();
        switch(shapeType){
          case 'sprite':
            map = `${ModuleBase}/resources/sprite.png`
          break
          case 'point light':
            map = showSource ? 
              `${ModuleBase}/resources/stars/star.png` : ''
          break
        }
      break
      case 'size'               : size = geoOptions[key]; break
      case 'subs'               : subs = geoOptions[key]; break
      case 'equirectangular'    : equirectangular = !!geoOptions[key]; break
      case 'equirectangularheightmap' : equirectangularHeightmap = !!geoOptions[key]; break
      case 'flipnormals'        : flipNormals = !!geoOptions[key]; break
      case 'shownormals'        : showNormals = !!geoOptions[key]; break
      case 'ispartitioned'      : isPartitioned = !!geoOptions[key]; break
      case 'partitionsize'      : partitionSize = +geoOptions[key]; break
      case 'partitionradius'    : partitionRadius = +geoOptions[key]; break
      case 'syncnormals'        : syncNormals = !!geoOptions[key]; break
      case 'offsetx'            : offsetX = geoOptions[key]; break
      case 'offsety'            : offsetY = geoOptions[key]; break
      case 'offsetz'            : offsetZ = geoOptions[key]; break
      case 'sphereize'          : sphereize = geoOptions[key]; break
      case 'rotationmode'       : rotationMode = geoOptions[key]; break
      case 'rebindtextures'     : rebindTextures = !!geoOptions[key]; break
      case 'closepath'          : closePath = !!geoOptions[key]; break
      case 'flipx'              : flipX = geoOptions[key]; break
      case 'flipy'              : flipY = geoOptions[key]; break
      case 'flipz'              : flipZ = geoOptions[key]; break
      case 'objx'               : objX = geoOptions[key]; break
      case 'objy'               : objY = geoOptions[key]; break
      case 'objz'               : objZ = geoOptions[key]; break
      case 'objroll'            : objRoll = geoOptions[key]; break
      case 'objpitch'           : objPitch = geoOptions[key]; break
      case 'objyaw'             : objYaw = geoOptions[key]; break
      case 'scaleuvx'           : scaleUVX = geoOptions[key]; break
      case 'scaleuvy'           : scaleUVY = geoOptions[key]; break
      case 'offsetuvx'          : offsetUVX = geoOptions[key]; break
      case 'offsetuvy'          : offsetUVY = geoOptions[key]; break
      case 'cullface'           : cullFace = geoOptions[key]; break
      case 'scalex'             : scaleX = geoOptions[key]; break
      case 'scaley'             : scaleY = geoOptions[key]; break
      case 'scalez'             : scaleZ = geoOptions[key]; break
      case 'wireframe'          : wireframe = !!geoOptions[key]; break
      case 'name'               : name = geoOptions[key]; break
      case 'color'              : color = geoOptions[key]; break
      case 'colormix'           : colorMix = geoOptions[key]; break
      case 'mapisdataarray'     : mapIsDataArray = !!geoOptions[key]; break
      case 'dataarraywidth'     : dataArrayWidth = +geoOptions[key]; break
      case 'dataarrayheight'    : dataArrayHeight = +geoOptions[key]; break
      case 'dataarrayformat'    : dataArrayFormat = geoOptions[key]; break
      case 'heightmapisdataarray' : heightmapIsDataArray = !!geoOptions[key]; break
      case 'heightmapdataarraywidth' : heightmapDataArrayWidth = +geoOptions[key]; break
      case 'heightmapdataarrayheight' : heightmapDataArrayHeight = +geoOptions[key]; break
      case 'heightmapdataarrayformat' : heightmapDataArrayFormat = geoOptions[key]; break
      case 'exportshape'        : exportShape = !!geoOptions[key]; break
      case 'downloadshape'      : downloadShape = !!geoOptions[key]; break
      case 'exportasobj'        : exportAsOBJ = !!geoOptions[key]; break
      case 'downloadasobj'      : downloadAsOBJ = !!geoOptions[key]; break
      case 'penumbra'           : penumbra = geoOptions[key]; break
      case 'url'                : url = geoOptions[key]; break
      case 'isfromzip'          : isFromZip = !!geoOptions[key]; break
      case 'map'                : map = geoOptions[key]; break
      case 'omap'               : omap = geoOptions[key]; break
      case 'glow'               : glow = !!geoOptions[key]; break
      case 'glowcolor'          : glowColor = geoOptions[key]; break
      case 'glowalpha'          : glowAlpha = geoOptions[key]; break
      case 'glowincludeshape'   : glowIncludeShape = !!geoOptions[key]; break
      case 'glowradius'         : glowRadius = geoOptions[key]; break
      case 'glowresolution'     : glowResolution = geoOptions[key]; break
      case 'glowrendertarget'   : glowRenderTarget = geoOptions[key]; break
      case 'heightmap'          : heightMap = geoOptions[key]; break
      case 'heightmapintensity' : heightMapIntensity = geoOptions[key]; break
      case 'maxheightmap'       : maxHeightmap = +geoOptions[key]; break
      case 'heightmapiscanvas'  : heightMapIsCanvas= !!geoOptions[key]; break
      case 'rows'               : rows = geoOptions[key]; break
      case 'cols'               : cols = geoOptions[key]; break
      case 'disabledepthtest'   : disableDepthTest = geoOptions[key]; break
      case 'canvastexturemix'   : canvasTextureMix = geoOptions[key]; break
      case 'canvastexture'      :
        canvasTexture = geoOptions[key]
        textureMode = 'canvas'
        break
      case 'involvecache'       : involveCache = !!geoOptions[key]; break
      case 'muted'              : muted = !!geoOptions[key]; break
      case 'lum'                : lum = geoOptions[key]; break
      case 'alpha'              : alpha = geoOptions[key]; break
      case 'geometrydata'       : geometryData = geoOptions[key]; break
      case 'precomputenormalassocs' : preComputeNormalAssocs = !!geoOptions[key]; break
      case 'texcoords'          : texCoords = geoOptions[key]; break
      case 'boundingcolor'      : boundingColor = geoOptions[key]; break
      case 'showbounding'       : showBounding = !!geoOptions[key]; break
      case 'issprite'           :
        isSprite = (!!geoOptions[key]) ? 1.0: 0.0; break
      case 'shapearrayissprite'           :
        shapeArrayIsSprite = (!!geoOptions[key]) ? 1.0: 0.0; break
      case 'overridespriteshapearrayorientation'           :
        overrideSpriteShapeArrayOrientation = (!!geoOptions[key]) ?
                                                   1.0: 0.0; break
      case 'islight'            :
        isLight = (!!geoOptions[key]) ? 1.0: 0.0; break
      case 'isparticle'         :
        isParticle = (!!geoOptions[key]) ? 1.0: 0.0; break
      case 'isline'             :
        isLine     = (!!geoOptions[key]) ? 1.0: 0.0; break
      case 'playbackspeed'      :
        playbackSpeed = geoOptions[key]; break
      case 'averagenormals'     :
        averageNormals = !!geoOptions[key];
        //preComputeNormalAssocs = averageNormals
      break
      default:
        geometry[key] = geoOptions[key]
      break
    }
  })
  
  // for texture auto-rebinding
  omap = map

  if(typeof objX     == 'undefined') objX     = 0
  if(typeof objY     == 'undefined') objY     = 0
  if(typeof objZ     == 'undefined') objZ     = 0
  if(typeof objRoll  == 'undefined') objRoll  = 0
  if(typeof objPitch == 'undefined') objPitch = 0
  if(typeof objYaw   == 'undefined') objYaw   = 0


  var tempCanvas1, tempCanvas2
  if(typeof geoOptions.canvasTexture != 'undefined'){
    if(canvasTextureMix == -1) canvasTextureMix = 1
    tempCanvas1 = geoOptions.canvasTexture
    delete geoOptions.canvasTexture
  }else{
    canvasTextureMix = 0
  }
  if(geoOptions.heightMapIsCanvas){
    tempCanvas2 = geoOptions.heightMap
    delete geoOptions.heightMap
    if(geoOptions?.heightmap) delete geoOptions.heightmap
  }
  geoOptions = structuredClone(geoOptions)

  if(typeof tempCanvas1 != 'undefined'){
    geoOptions.canvasTexture = tempCanvas1
  }
  if(typeof tempCanvas2 != 'undefined'){
    geoOptions.heightMap = tempCanvas2
  }
  
  
  //if(sphereize) averageNormals = true

  var uvs                   = []
  var oUvs                  = []
  var normals               = []
  var vertices              = []
  var offsets               = []
  var normalVecs            = []
  var flatShadingNormalVecs = []
  var shapeData             = []
  var vstate                = []
  var nstate                = []
  var nvstate               = []
  var fsnvstate             = []
  var stride                = ''
  var oCamX                 = ''
  var oCamY                 = ''
  var oCamZ                 = ''
  var oCamRoll              = ''
  var oCamPitch             = ''
  var oCamYaw               = ''
  var partitions            = []

  var fileURL, hint
  var resolvedFromCache = false
  
  if(shapeType.indexOf('custom shape') != -1 || (url && shapeType == 'lines')){
    fileURL = url
    hint = `${shapeType} ${name} (${url})`
  }else{
    hint = `${shapeType}_${subs}`
    if(subs < 5 && hint){
      var fileBase
      if(1)switch(hint){
        //case 'cylinder_0':
        //case 'cylinder_1':
        //case 'cylinder_2':
        //case 'cylinder_3':
        case 'torus_0':
        case 'torus knot_0':
        case 'tetrahedron_0':
        case 'tetrahedron_1':
        case 'tetrahedron_2':
        case 'tetrahedron_3':
        case 'tetrahedron_4':
        case 'tetrahedron_5':
        case 'octahedron_0':
        case 'octahedron_1':
        case 'octahedron_2':
        case 'octahedron_3':
        case 'octahedron_4':
        case 'octahedron_5':
        case 'cube_0':
        case 'cube_1':
        case 'cube_2':
        case 'cube_3':
        case 'cube_4':
        case 'cube_5':
        case 'dodecahedron_0':
        case 'dodecahedron_1':
        case 'dodecahedron_2':
        case 'dodecahedron_3':
        case 'dodecahedron_4':
        case 'dodecahedron_5':
        case 'icosahedron_0':
        case 'icosahedron_1':
        case 'icosahedron_2':
        case 'icosahedron_3':
        case 'icosahedron_4':
        case 'icosahedron_5':
          if(sphereize<0){
            sphereize /= hint.indexOf('tetrahedron') != -1 ? 3 : 1
            sphereize /= hint.indexOf('octahedron') != -1 ? 2 : 1
            sphereize /= hint.indexOf('cube') != -1 ? 1.5 : 1
          }
          if((hint != 'torus_0') ||
             (rows == 16 && cols == 40) ||
             (hint == 'torus_0' && rows == 16 && cols == 40) ||
             (hint == 'torus knot_0' && rows == 16 && cols == 40) 
             ){
            resolved = true;
            url = `${ModuleBase}/new%20shapes/`
            switch(hint){
              case 'torus_0':
                fileURL = `${url}torus_5kpoly.obj`
                shapeType = 'obj'
              break
              case 'torus knot_0':
                fileURL = `${url}torus_knot_6kpoly.obj`
                shapeType = 'obj'
              break
              default:
                fileURL = `${url}${hint}.json`
              break
            }
            if(involveCache && (cacheItem = cache.geometry.filter(v=>v.url==fileURL)).length){
              console.log(`found geometry (${hint}) in cache... using it`)
              var data          = cacheItem[0].data
              if(data?.normalAssocs) normalAssocs = data.normalAssocs
              if(data?.flatShadingNormalVecs) {
                flatShadingNormalVecs = new Float32Array(data.flatShadingNormalVecs)
              }
              vertices              = new Float32Array(data.vertices)
              normals               = new Float32Array(data.normals)
              normalVecs            = new Float32Array(data.normalVecs)
              uvs                   = new Float32Array(data.uvs)
              resolvedFromCache     = true
              resolved = true
            }else{
              switch(shapeType){
                case 'obj':
                  shape = await LoadOBJ(fileURL, 1, 0,0,0,0,0,0, false, true)
                  vertices = shape.vertices
                  normals  = shape.normals
                  uvs      = shape.uvs
                  normalVecs = []
                  for(var i = 0; i < vertices.length; i++){
                    vertices[i] *= size/2
                  }
                  for(var i = 0; i < normals.length; i += 6){
                    var x = normals[i+3] - normals[i+0]
                    var y = normals[i+4] - normals[i+1]
                    var z = normals[i+5] - normals[i+2]
                    d=Math.hypot(x,y,z)
                    var x1 = normals[i+0] *= size/2
                    var y1 = normals[i+1] *= size/2
                    var z1 = normals[i+2] *= size/2
                    normals[i+3] = x1 + x/d
                    normals[i+4] = y1 + y/d
                    normals[i+5] = z1 + z/d
                    normalVecs.push(x/d,y/d,z/d)
                  }
                break
                default:
                  await fetch(fileURL).then(res=>res.json()).then(data => {
                    if(data?.normalAssocs) normalAssocs = data.normalAssocs
                    if(data?.flatShadingNormalVecs) {
                      flatShadingNormalVecs = data.flatShadingNormalVecs.map(v=>-v)
                    }
                    if(data?.stride) stride = data.stride
                    if(data?.fsnvstate) fsnvstate= data.shapeData.map(v=>v)
                    if(data?.shapeData) {
                      isShapeArray = true
                      shapeData = data.shapeData.map(v=>v)
                    }
                    if(data?.vstate) vstate = data.vstate.map(v=>v)
                    if(data?.nvstate) nvstate = data.nvstate.map(v=>v)
                    //if(data?.uvstate) {
                    //  uvs = data.uvstate.map(v=>-v)
                    //}else{
                      uvs         = data.uvs
                    //}
                    if(data?.nstate) {
                      geometry.nstate = data.nstate.map(v=>-v)
                    }
                    vertices    = data.vertices
                    normals     = data.normals
                    normalVecs  = data.normalVecs.map(v=>-v)
                    cache.geometry.push({data: structuredClone(data), url: fileURL})
                  })
                break
              }

              resolved = true
            }
          }else{
            // unresolved shape
          }
        break
      }
    }
  }
  if(!resolved){
    // involve cache
    switch(shapeType){
      case 'custom shape': case 'lines': case 'obj':
        if(shapeType == 'lines'){
          if(!url) break
          isLine = true
        }
        if(typeof geometryData.vertices == 'undefined' && involveCache &&
           (cacheItem = cache.customShapes.filter(v=>v.url==url)).length){
          console.log(`found custom shape in cache... using it`)
          var data   = cacheItem[0].data
          if(data?.normalAssocs) normalAssocs = data.normalAssocs
          if(data?.flatShadingNormalVecs) flatShadingNormalVecs = data.flatShadingNormalVecs
          vertices   = data.vertices
          normals    = data.normals
          normalVecs = data.normalVecs
          uvs        = data.uvs
          resolved = true
          resolvedFromCache = true
        }
        if(!resolved){
          if(typeof geometryData.vertices != 'undefined' &&
             geometryData.vertices.length){
            if(geometryData?.normalAssocs) normalAssocs = geometryData.normalAssocs
            if(geometryData?.flatShadingNormalVecs) flatShadingNormalVecs = geometryData.flatShadingNormalVecs
            vertices    = geometryData.vertices
            normals     = geometryData.normals
            normalVecs  = geometryData.normalVecs
            uvs         = geometryData.uvs

            if(data?.stride) stride = data.stride
            if(data?.fsnvstate) fsnvstate= data.shapeData.map(v=>v)
            if(data?.shapeData) {
              isShapeArray = true
              shapeData = data.shapeData.map(v=>v)
            }
            if(data?.vstate) vstate = data.vstate.map(v=>v)
            if(data?.nvstate) nvstate = data.nvstate.map(v=>v)

            resolved    = true
            //cache.customShapes.push({data: structuredClone(geometryData), url})
          }else{
            if(fileURL?.toLowerCase().substr(fileURL.length-4) == '.zip'){
              var brk = 'PK'
              await fetch(fileURL).then(res=>res.blob()).then(async data => {
                ;await (new zip.ZipReader(await new zip.BlobReader(data))).getEntries()
                .then( async res => {
                  var el = await res[0].getData(new zip.BlobWriter())
                  await el.text().then(data=>{
                    var ct = 0
                    brk = data.substr(0,2)
                    do{ ct++ }while(brk=='PK');
                    data = JSON.parse(data)
                    if(data?.normalAssocs) normalAssocs = data.normalAssocs
                    if(data?.flatShadingNormalVecs) flatShadingNormalVecs = data.flatShadingNormalVecs
                    vertices     = data.vertices
                    normals      = data.normals
                    normalVecs   = data.normalVecs
                    uvs          = data.uvs
                    if(data?.stride) stride = data.stride
                    if(data?.fsnvstate) fsnvstate= data.shapeData.map(v=>v)
                    if(data?.shapeData) {
                      isShapeArray = true
                      shapeData = data.shapeData.map(v=>v)
                    }
                    if(data?.vstate) vstate = data.vstate.map(v=>v)
                    if(data?.nvstate) nvstate = data.nvstate.map(v=>v)
                    resolved     = true
                    cache.customShapes.push({data: structuredClone(data), url})
                  })
                })
                var ct=0
                do{ ct++ }while(brk=='PK');
              })
            }else{
              if(typeof fileURL != 'undefined'){
                await fetch(fileURL).then(res=>res.json()).then(data=>{
                  if(data?.normalAssocs) normalAssocs = data.normalAssocs
                  if(data?.flatShadingNormalVecs) flatShadingNormalVecs = data.flatShadingNormalVecs
                  vertices     = data.vertices
                  normals      = data.normals
                  normalVecs   = data.normalVecs
                  uvs          = data.uvs
                  if(data?.stride) stride = data.stride
                  if(data?.fsnvstate) fsnvstate= data.shapeData.map(v=>v)
                  if(data?.shapeData) {
                    isShapeArray = true
                    shapeData = data.shapeData.map(v=>v)
                  }
                  if(data?.vstate) vstate = data.vstate.map(v=>v)
                  if(data?.nvstate) nvstate = data.nvstate.map(v=>v)
                  resolved     = true
                  cache.customShapes.push({data: structuredClone(data), url})
                })
              }
            }
          }
        }
      break
      default: break
    }
  }

  if(!resolved){
    switch(shapeType){
      case 'tetrahedron':
        sphereize /= sphereize < 0 ? 3 : 1
        if(equirectangular == -1) equirectangular = true
        if(equirectangularHeightmap == -1) equirectangularHeightmap = true
        shape = await Tetrahedron(size, subs, sphereize, flipNormals, shapeType)
        shape.geometry.map(v => {
          vertices.push(...v.position)
          normals.push(...v.normal)
          uvs.push(...v.texCoord)
        })
      break
      case 'octahedron':
        sphereize /= sphereize < 0 ? 2 : 1
        if(equirectangular == -1) equirectangular = true
        if(equirectangularHeightmap == -1) equirectangularHeightmap = true
        shape = await Octahedron(size, subs, sphereize, flipNormals, shapeType)
        shape.geometry.map(v => {
          vertices.push(...v.position)
          normals.push(...v.normal)
          uvs.push(...v.texCoord)
        })
      break
      case 'icosahedron':
        if(equirectangular == -1) equirectangular = true
        if(equirectangularHeightmap == -1) equirectangularHeightmap = true
        shape = await Icosahedron(size, subs, sphereize, flipNormals, shapeType)
        shape.geometry.map(v => {
          vertices.push(...v.position)
          normals.push(...v.normal)
          uvs.push(...v.texCoord)
        })
      break
      case 'sphere':
        if(rows == 16 && cols == 40){
          rows = 32
          cols = 64
          var tempURL = `${ModuleBase}/resources/objs/sphere_0.obj`
          shape = await LoadOBJ(tempURL, size, 0,0,0,0,0,0, false, true)
          vertices = shape.vertices
          normals  = shape.normals
          uvs      = shape.uvs
        }else{
          shape = await Sphere(size, subs, sphereize,
                        flipNormals, shapeType, rows, cols)
          shape.geometry.map(v => {
            vertices.push(...v.position)
            normals.push(...v.normal)
            uvs.push(...v.texCoord)
          })
        }
      break
      case 'torus':
        shape = await Torus(size, subs, sphereize,
                      flipNormals, shapeType, rows, cols)
        shape.geometry.map(v => {
          vertices.push(...v.position)
          normals.push(...v.normal)
          uvs.push(...v.texCoord)
        })
      break
      case 'torus knot':
        shape = await TorusKnot(size, subs, rows, cols, sphereize,
                      flipNormals, shapeType)
        shape.geometry.map(v => {
          vertices.push(...v.position)
          normals.push(...v.normal)
          uvs.push(...v.texCoord)
        })
      break
      case 'cylinder':
        shape = await LoadOBJ(`${ModuleBase}/prebuilt%20shapes/cylinder.obj`,
                        size, 0,0,0,0,0,0, false, true)
        vertices = shape.vertices
        normals  = shape.normals
        uvs      = shape.uvs
        /*
        shape = await Cylinder(size, subs, rows, cols, sphereize,
                      flipNormals, shapeType)
        shape.geometry.map(v => {
          vertices.push(...v.position)
          normals.push(...v.normal)
          uvs.push(...v.texCoord)
        })
        */
      break
      case 'dynamic':
        shape = await GeometryFromRaw(geometryData, texCoords,
            size, subs+1, sphereize, flipNormals,
            !!geometryData.filter(v=>v.length==4).length,
            shapeType)
        shape.geometry.map(v => {
          vertices.push(...v.position)
          if(flipNormals){
            normals.push(...v.normal.map(v=>v*=-1))
          }else{
            normals.push(...v.normal)
          }
          if(typeof v.texCoord != 'undefined' && v.texCoord.length)
            uvs.push(...v.texCoord)
        })
      break
      case 'lines':
        isLine = 1.0
        for(var i = 0; i < geometryData.length; i++){
          for(var m = 0; m<geometryData[i].length; m++){
            //vertices.push(geometryData[i][m] * (m%3?1:-1))
            vertices.push(geometryData[i][m] * (m%3?1:-1))
          }
        }
      break
      case 'bspline':
        isLine = 1.0
        geoOptions.omitShape = true
        await BSpline (renderer, geoOptions).then(res => {
          res.curve.map(v => {
            vertices.push(...v)
          })
        })
      break
      case 'curveto':
        isLine = 1.0
        geoOptions.omitShape = true
        await CurveTo (renderer, geoOptions).then(res => {
          res.map(v => {
            vertices.push(...v)
          })
        })
      break
      case 'cube':
        sphereize /= sphereize < 0 ? 1.5 : 1
        shape = await Cube(size, subs, sphereize, flipNormals, shapeType)
        shape.geometry.map(v => {
          vertices.push(...v.position)
          normals.push(...v.normal)
          uvs.push(...v.texCoord)
        })
      break
      case 'rectangle': case 'rect':
        shapeType = 'rectangle'
        shape = await Rectangle(size, subs, sphereize, flipNormals, shapeType)
        shape.geometry.map(v => {
          vertices.push(...v.position)
          normals.push(...v.normal)
          uvs.push(...v.texCoord)
        })
      break
      case 'sprite':
        isSprite = true
        shape = await Rectangle(size, subs, sphereize, flipNormals, shapeType)
        shape.geometry.map(v => {
          vertices.push(...v.position)
          normals.push(...v.normal)
          uvs.push(...v.texCoord)
        })
      break
      case 'particles':
        isParticle = 1.0
        for(var i = 0; i < geometryData.length; i++){
          for(var m = 0; m<geometryData[i].length; m++){
            //vertices.push(geometryData[i][m] * (m%3?1:-1))
            vertices.push(geometryData[i][m] * (m%3?1:1))
          }
        }
      break
      case 'point light':
        isLight = true
        if(!showSource){
          shape = { geometry: [] }
        }else{
          shape = await Rectangle(Math.max(size, .5) , subs+1, sphereize, flipNormals, shapeType)
        }
        shape.geometry.map(v => {
          vertices.push(...v.position)
          normals.push(...v.normal)
          uvs.push(...v.texCoord)
        })
      break
      case 'obj':
        if(geometryData.length){
          var ret = { vertices: [], normals: [], uvs: [] }
          var vInd = []
          var nInd = []
          var uInd = []
          var fInd = []
          ProcessOBJData(geometryData, vInd, nInd, uInd, fInd, ret)
          OBJFinishing(ret)
          vertices    = ret.vertices
          normals     = ret.normals
          //normalVecs  = ret.normalVecs
          uvs         = ret.uvs
          resolved    = true
        }else{
          shape = await LoadOBJ(url, size, 0,0,0,0,0,0, false, true)
          vertices = shape.vertices
          normals  = shape.normals
          uvs      = shape.uvs
        }
      break
      case 'dodecahedron':
        if(equirectangular == -1) equirectangular = true
        if(equirectangularHeightmap == -1) equirectangularHeightmap = true
        shape = await Dodecahedron(size, subs, sphereize, flipNormals, shapeType)
        shape.geometry.map(v => {
          vertices.push(...v.position)
          normals.push(...v.normal)
          uvs.push(...v.texCoord)
        })
      break
    }
    
    /*for(var i=0; i<vertices.length; i+=3){
       vertices[i+0] *= scaleX
       vertices[i+1] *= scaleY
       vertices[i+2] *= scaleZ
    }
    
    // scale normals, with shape if scaled
    if(1||shapeType != 'obj' &&
       shapeType != 'customShape'){
         for(var i=0; i<normals.length; i+=6){
        var nx = normals[i+3] - normals[i+0]
        var ny = normals[i+4] - normals[i+1]
        var nz = normals[i+5] - normals[i+2]
        normals[i+0] *= scaleX
        normals[i+1] *= scaleY
        normals[i+2] *= scaleZ
        normals[i+3] = normals[i+0] + nx
        normals[i+4] = normals[i+1] + ny
        normals[i+5] = normals[i+2] + nz
      }
    }*/
  }else{
    switch(shapeType){
      case 'tetrahedron': case 'octahedron':
      case 'dodecahedron': case 'icosahedron':
      if(equirectangular == -1) equirectangular = true
      if(equirectangularHeightmap == -1) equirectangularHeightmap = true
      break
    }
  }
  
  // floating point correction (eliminates 'line' at some borders)
  //if(typeof uvs != 'undefined')  uvs = uvs.map(v=> v -= .001 )

  if(offsetUVX != 0 || offsetUVY != 0) {
    for(var i = 0; i<uvs.length; i+=2){
      uvs[i+0] += offsetUVX
      uvs[i+1] += offsetUVY
    }
  }

  oUvs = new Float32Array(uvs)
  oScaleUVX = scaleUVX
  oScaleUVY = scaleUVY
  
  if(scaleUVX != 1 || scaleUVY != 1) {
    for(var i = 0; i<uvs.length; i+=2){
      uvs[i+0] *= scaleUVX
      uvs[i+1] *= scaleUVY
    }
  }

  
  if(shapeType == 'obj' && (scaleX != 1 || scaleY != 1 || scaleZ != 1)){
    for(var i = 0; i< vertices.length; i+=3){
      vertices[i+0] *= scaleX
      vertices[i+1] *= scaleY
      vertices[i+2] *= scaleZ
    }
    for(var i = 0; i< normals.length; i+=6){
      var x1 = normals[i+0] *= scaleX
      var y1 = normals[i+1] *= scaleY
      var z1 = normals[i+2] *= scaleZ
      var x2 = normals[i+3] *= scaleX
      var y2 = normals[i+4] *= scaleY
      var z2 = normals[i+5] *= scaleZ
      var d = Math.hypot(x2-x1, y2-y1, z2-z1)
      normals[i+3] = x1 + (x2-x1)/d
      normals[i+4] = y1 + (y2-y1)/d
      normals[i+5] = z1 + (z2-z1)/d
    }
  }
  
  //sphereize
  if(shapeType != 'lines' && shapeType != 'particles' && !isParticle &&
     shapeType != 'custom shape' && shapeType != 'obj' && shapeType != 'dynamic' ||
     ((scaleX != 1 || scaleY != 1 || scaleZ != 1) && shapeType != 'obj')){
       // && (sphereize || scaleX != 1 || scaleY != 1 || scaleZ != 1)){
    var ip1 = sphereize
    var ip2 = 1 -sphereize
    
    var maxd = -6e6
    for(var i = 0; i< vertices.length; i+=3){
      var d, val, nx, ny, nz
    
      var X = vertices[i+0]
      var Y = vertices[i+1]
      var Z = vertices[i+2]
      if((d=Math.hypot(X, Y, Z)) > maxd) maxd = d
    }
    
    var maxd2 = -6e6
    for(var i = 0; i< vertices.length; i+=3){
      var d, val, nx, ny, nz
    
      var X = vertices[i+0] / maxd
      var Y = vertices[i+1] / maxd
      var Z = vertices[i+2] / maxd
      d = Math.hypot(X,Y,Z) + .0001
      X /= d
      Y /= d
      Z /= d
      X *= ip1 + d*ip2
      Y *= ip1 + d*ip2
      Z *= ip1 + d*ip2
      vertices[i+0] = X
      vertices[i+1] = Y
      vertices[i+2] = Z
      if((d=Math.hypot(X, Y, Z)) > maxd2) maxd2 = d
    }
    for(var i = 0; i < vertices.length; i +=3){
      vertices[i+0] /= maxd2
      vertices[i+1] /= maxd2
      vertices[i+2] /= maxd2
      vertices[i+0] *= size * scaleX
      vertices[i+1] *= size * scaleY
      vertices[i+2] *= size * scaleZ
      
      var ox = normals[i*2+0]
      var oy = normals[i*2+1]
      var oz = normals[i*2+2]

      normals[i*2+0] += vertices[i+0] - ox
      normals[i*2+1] += vertices[i+1] - oy
      normals[i*2+2] += vertices[i+2] - oz
      normals[i*2+3] += vertices[i+0] - ox
      normals[i*2+4] += vertices[i+1] - oy
      normals[i*2+5] += vertices[i+2] - oz

      //normals[i*2+0] *= scaleX
      //normals[i*2+1] *= scaleY
      //normals[i*2+2] *= scaleZ
      //normals[i*2+3] *= scaleX
      //normals[i*2+4] *= scaleY
      //normals[i*2+5] *= scaleZ
      
    }
  }

  // create parallel normal array for flat shading, if used
  switch(shapeType){
    case 'particles':
    case 'lines':
    case 'point light':
    case 'sprite':
      // normal-irrelevant shape types
    break
    default:
      // all other shapes
      var x1, y1, z1, x2, y2, z2, x3, y3, z3, ax, ay, az
      for(var i = 0; i < vertices.length; i+=9){
        x1 = vertices[i+0]
        y1 = vertices[i+1]
        z1 = vertices[i+2]
        x2 = vertices[i+3]
        y2 = vertices[i+4]
        z2 = vertices[i+5]
        x3 = vertices[i+6]
        y3 = vertices[i+7]
        z3 = vertices[i+8]
        var ar = Normal([[x1,y1,z1],[x2,y2,z2],[x3,y3,z3]])
        for(var m = 0; m < 3; m++){
          flatShadingNormalVecs[i+0+m*3] = ar[3]-ar[0]
          flatShadingNormalVecs[i+1+m*3] = ar[4]-ar[1]
          flatShadingNormalVecs[i+2+m*3] = ar[5]-ar[2]
        }
      }
    break
  }

  
  
  if(averageNormals && !syncNormals) {
    AverageNormals(vertices, normals, shapeType, normalVecs, flipNormals, flatShadingNormalVecs)
  }

  if(shapeType == 'dynamic' || preComputeNormalAssocs) {
    // pre-compute coincidental normals for averaging
    // var vertices = geometry.vertices
    // geometry.preComputeNormalAssocs = true
    normalAssocs = []
    for(var i = 0; i < vertices.length; i+=3){
      var X1 = vertices[i+0]
      var Y1 = vertices[i+1]
      var Z1 = vertices[i+2]
      var a = []
      for(var j = 0; j < vertices.length; j+=3){
        var X2 = vertices[j+0]
        var Y2 = vertices[j+1]
        var Z2 = vertices[j+2]
        
        if(Math.hypot(X1-X2, Y1-Y2, Z1-Z2) < .001){
          a.push(j)
        }
      }
      normalAssocs.push(a)
    }
    //ComputeNormalAssocs(ret)
  }

  if(!resolved && (1 || shapeType != 'custom shape') &&
    !isParticle && !isLine && !averageNormals &&
     (!resolvedFromCache || !resolved)){
    normalVecs            = []
    //flatShadingNormalVecs = []
    for(var i=0; i<normals.length; i+=6){
      let X = normals[i+3] - normals[i+0]
      let Y = normals[i+4] - normals[i+1]
      let Z = normals[i+5] - normals[i+2]
      normalVecs.push(X,Y,Z)
      //flatShadingNormalVecs.push(X,Y,Z)
    }
  }

  if((shapeType == 'custom shape' || shapeType == 'obj') && 
    (objPitch || objRoll || objYaw || objX || objY || objZ)){
    for(var i = 0; i < vertices.length; i+=3){
      var x = vertices[i+0]
      var y = vertices[i+1]
      var z = vertices[i+2]
      var ar = R_pyr(x, y, z, {roll:objRoll, pitch:objPitch, yaw:objYaw})
      vertices[i+0] = ar[0] + objX
      vertices[i+1] = ar[1] + objY
      vertices[i+2] = ar[2] + objZ
      if(normals.length){
        for(var m = 2; m--;){
          x = normals[i*2+0+m*3]
          y = normals[i*2+1+m*3]
          z = normals[i*2+2+m*3]
          var ar = R_pyr(x, y, z, {roll:objRoll, pitch:objPitch, yaw:objYaw})
          normals[i*2+0+m*3] = ar[0] + objX
          normals[i*2+1+m*3] = ar[1] + objY
          normals[i*2+2+m*3] = ar[2] + objZ
        }
        x = normalVecs[i+0]
        y = normalVecs[i+1]
        z = normalVecs[i+2]
        var ar = R_pyr(x, y, z, {roll:objRoll, pitch:objPitch, yaw:objYaw})
        normalVecs[i+0] = ar[0]
        normalVecs[i+1] = ar[1]
        normalVecs[i+2] = ar[2]
        x = flatShadingNormalVecs[i+0]
        y = flatShadingNormalVecs[i+1]
        z = flatShadingNormalVecs[i+2]
        var ar = R_pyr(x, y, z, {roll:objRoll, pitch:objPitch, yaw:objYaw})
        flatShadingNormalVecs[i+0] = ar[0]
        flatShadingNormalVecs[i+1] = ar[1]
        flatShadingNormalVecs[i+2] = ar[2]
      }
    }
  }
  
  
  if(flipX){
    for(var i=0; i< vertices.length; i+=3){
      vertices[i+1] *= -1
    }
  }
  if(flipY){
    for(var i=0; i< vertices.length; i+=3){
      vertices[i+1] *= -1
    }
  }
  if(flipZ){
    for(var i=0; i< vertices.length; i+=3){
      vertices[i+1] *= -1
    }
  }
  
  if(flipNormals && !averageNormals) {
    for(var i=0; i<normals.length; i+=6){
      normals[i+3] = normals[i+0] - (normals[i+3]-normals[i+0])
      normals[i+4] = normals[i+1] - (normals[i+4]-normals[i+1])
      normals[i+5] = normals[i+2] - (normals[i+5]-normals[i+2])
    }
    for(var i=0; i<normalVecs.length; i+=3){
      normalVecs[i+0] *= -1
      normalVecs[i+1] *= -1
      normalVecs[i+2] *= -1
    }
    for(var i=0; i<flatShadingNormalVecs.length; i+=3){
      flatShadingNormalVecs[i+0] *= -1
      flatShadingNormalVecs[i+1] *= -1
      flatShadingNormalVecs[i+2] *= -1
    }
  }
  
  if(exportShape){
    var popup = document.createElement('div')
    popup.style.position = 'fixed'
    popup.style.zIndex = 100000
    popup.style.left = '50%'
    popup.style.top = '50%'
    popup.style.transform = 'translate(-50%, -50%)'
    popup.style.background = '#0008'
    popup.style.padding = '20px'
    popup.style.width = '600px'
    popup.style.height = '350px'
    popup.style.border = '1px solid #fff4'
    popup.style.borderRadius = '5px'
    popup.style.fontFamily = 'monospace'
    popup.style.fontSize = '20px'
    popup.style.color = '#fff'
    var titleEl = document.createElement('div')
    titleEl.style.fontSize = '24px'
    titleEl.style.color = '#0f8c'
    titleEl.innerHTML = `Export Coordinates File -> ${shapeType} ` + (geoOptions?.name ? `(${geoOptions.name})` : '') + '<br><br>'
    popup.appendChild(titleEl)
    var output = document.createElement('div')
    //output.id = 'shapeDataOutput' + geometry.name + geometry.shapeType
    output.style.minWidth = '100%'
    output.style.height = '250px'
    output.style.background = '#333'
    output.style.border = '1px solid #fff4'
    output.style.overflowY = 'auto'
    output.style.wordWrap = 'break-word'
    output.style.color = '#888'
    output.style.fontSize = '10px'
    popup.appendChild(output)
    var copyButton = document.createElement('button')
    copyButton.style.border = 'none'
    copyButton.style.padding = '3px'
    copyButton.style.cursor = 'pointer'
    copyButton.fontSize = '20px'
    copyButton.style.borderRadius = '10px'
    copyButton.style.margin = '10px'
    copyButton.style.minWidth = '100px'
    copyButton.innerHTML = '📋 copy'
    copyButton.title = "copy shape data to clipboard"
    copyButton.onclick = () => {
      var range = document.createRange()
      range.selectNode(output)
      window.getSelection().removeAllRanges()
      window.getSelection().addRange(range)
      document.execCommand("copy")
      window.getSelection().removeAllRanges()
      copyButton.innerHTML = 'COPIED!'
      setTimeout(() => {
        copyButton.innerHTML = '📋 copy'
      } , 1000)
    }
    popup.appendChild(copyButton)
    var closeButton = document.createElement('button')
    closeButton.onclick = () => popup.remove()
    
    closeButton.style.border = 'none'
    closeButton.style.padding = '3px'
    closeButton.style.cursor = 'pointer'
    closeButton.fontSize = '20px'
    closeButton.style.borderRadius = '10px'
    closeButton.style.margin = '10px'
    closeButton.style.background = '#faa'
    closeButton.style.minWidth = '100px'
    closeButton.innerHTML = 'close'
    popup.appendChild(closeButton)
    
    var processedOutput = {
      vertices: [],
      normals: [],
      normalVecs: [],
      uvs: [],
      flatShadingNormalVecs: [],
    }
    vertices.map(v => processedOutput.vertices.push(Math.round(v*1e3) / 1e3))
    if(geometry.preComputeNormalAssocs){
      processedOutput.normalAssocs = []
      geometry.normalAssocs.map(v => processedOutput.vertices.push(v))
    }
    for(var i = 0; i < normals.length; i+=6){
      
      var X1 = normals[i+0]
      var Y1 = normals[i+1]
      var Z1 = normals[i+2]
      var X2 = flipNormals ? normals[i+0] - (normals[i+3] - normals[i+0]) : normals[i+3]
      var Y2 = flipNormals ? normals[i+1] - (normals[i+4] - normals[i+1]) : normals[i+4]
      var Z2 = flipNormals ? normals[i+2] - (normals[i+5] - normals[i+2]) : normals[i+5]
      X1 = Math.round(X1*1e3) / 1e3
      Y1 = Math.round(Y1*1e3) / 1e3
      Z1 = Math.round(Z1*1e3) / 1e3
      X2 = Math.round(X2*1e3) / 1e3
      Y2 = Math.round(Y2*1e3) / 1e3
      Z2 = Math.round(Z2*1e3) / 1e3
      processedOutput.normals.push(X1,Y1,Z1, X2,Y2,Z2)
    }
    for(var i = 0; i < normalVecs.length; i++){
      processedOutput.normalVecs.push((flipNormals ? -1 : 1) * Math.round(normalVecs[i]*1e3) / 1e3)
    }
    for(var i = 0; i < flatShadingNormalVecs.length; i++){
      processedOutput.flatShadingNormalVecs.push((flipNormals ? -1 : 1) * Math.round(flatShadingNormalVecs[i]*1e3) / 1e3)
    }
    if(geometry.equirectangular){
      for(var i = 0; i< geometry.vertices.length; i+=3){
        hvx = geometry.vertices[i+0]
        hvy = geometry.vertices[i+1]
        hvz = geometry.vertices[i+2]
        d   = Math.hypot(hvx, hvy, hvz) + .0001
        p   = Math.atan2(hvx, hvz)
        for(var m = 0; m < (i%9)/3|0; m++){
          var test = uvs[(i/3|0)*2-(2+m*2)] * 2 * Math.PI
          if(Math.abs(test - p) > Math.PI) {
            p += (p < test ? 1 : -1) * Math.PI*2
          }
        }
        p1  = p / Math.PI / 2
        p2  = Math.acos(hvy / d) / Math.PI
        p1 = Math.round(p1*1e3)/1e3
        p2 = Math.round(p2*1e3)/1e3
        uvs.push(p1, p2)
      }
    }else{
      uvs.map(v => processedOutput.uvs.push(Math.round(v*1e3) / 1e3))
    }
    if(geometry.isShapeArray){
      processedOutput.shapeData = geometry.shapeData
      if(geometry?.stride){
        processedOutput.stride = geometry.stride
      }
      if(geometry?.vstate){
        processedOutput.vstate = []
        geometry.vstate.map(v => {
          processedOutput.vstate.push(Math.round(v*1e3) / 1e3)
        })
      }
      if(geometry?.nstate){
        processedOutput.nstate = []
        geometry.nstate.map(v => {
          processedOutput.nstate.push(Math.round(v*1e3) / 1e3)
        })
      }
      if(geometry?.nvstate){
        processedOutput.nvstate = []
        geometry.nvstate.map(v => {
          processedOutput.nvstate.push(Math.round(v*1e3) / 1e3)
        })
      }
      if(geometry?.fsnvstate){
        processedOutput.fsnvstate = []
        geometry.fsnvstate.map(v => {
          processedOutput.fsnvstate.push(Math.round(v*1e3) / 1e3)
        })
      }
      /*
      if(geometry?.uvs){
        processedOutput.uvs = []
        geometry.uvs.map(v => {
          processedOutput.uvs.push(Math.round(v*1e3) / 1e3)
        })
      }
      */
    }
    output.innerHTML = JSON.stringify(processedOutput)
    document.body.appendChild(popup)
  }

  if(exportAsOBJ){
    var popup = document.createElement('div')
    popup.style.position = 'fixed'
    popup.style.zIndex = 100000
    popup.style.left = '50%'
    popup.style.top = '50%'
    popup.style.transform = 'translate(-50%, -50%)'
    popup.style.background = '#0008'
    popup.style.padding = '20px'
    popup.style.width = '600px'
    popup.style.height = '350px'
    popup.style.border = '1px solid #fff4'
    popup.style.borderRadius = '5px'
    popup.style.fontFamily = 'monospace'
    popup.style.fontSize = '20px'
    popup.style.color = '#fff'
    var titleEl = document.createElement('div')
    titleEl.style.fontSize = '24px'
    titleEl.style.color = '#0f8c'
    titleEl.innerHTML = `Export OBJ File -> ${shapeType} ` + (geoOptions?.name ? `(${geoOptions.name})` : '') + '<br><br>'
    popup.appendChild(titleEl)
    var output = document.createElement('div')
    //output.id = 'shapeDataOutput' + geometry.name + geometry.shapeType
    output.style.minWidth = '100%'
    output.style.height = '250px'
    output.style.background = '#333'
    output.style.border = '1px solid #fff4'
    output.style.overflowY = 'auto'
    output.style.wordWrap = 'break-word'
    output.style.color = '#888'
    output.style.fontSize = '10px'
    popup.appendChild(output)
    var copyButton = document.createElement('button')
    copyButton.style.border = 'none'
    copyButton.style.padding = '3px'
    copyButton.style.cursor = 'pointer'
    copyButton.fontSize = '20px'
    copyButton.style.borderRadius = '10px'
    copyButton.style.margin = '10px'
    copyButton.style.minWidth = '100px'
    copyButton.innerHTML = '📋 copy'
    copyButton.title = "copy shape data to clipboard"
    copyButton.onclick = () => {
      var range = document.createRange()
      range.selectNode(output)
      window.getSelection().removeAllRanges()
      window.getSelection().addRange(range)
      document.execCommand("copy")
      window.getSelection().removeAllRanges()
      copyButton.innerHTML = 'COPIED!'
      setTimeout(() => {
        copyButton.innerHTML = '📋 copy'
      } , 1000)
    }
    popup.appendChild(copyButton)
    var closeButton = document.createElement('button')
    closeButton.onclick = () => popup.remove()
    
    closeButton.style.border = 'none'
    closeButton.style.padding = '3px'
    closeButton.style.cursor = 'pointer'
    closeButton.fontSize = '20px'
    closeButton.style.borderRadius = '10px'
    closeButton.style.margin = '10px'
    closeButton.style.background = '#faa'
    closeButton.style.minWidth = '100px'
    closeButton.innerHTML = 'close'
    popup.appendChild(closeButton)
    
    var str = GeoToOBJ({ vertices, normalVecs, uvs, shapeType, averageNormals, flatShadingNormalVecs })
    str = str.replaceAll('\n', '<br>')
    output.innerHTML = str
    document.body.appendChild(popup)
  }


  if(!resolvedFromCache){
    vertices              = new Float32Array(vertices)
    normals               = new Float32Array(normals)
    normalVecs            = new Float32Array(normalVecs)
    flatShadingNormalVecs = new Float32Array(flatShadingNormalVecs)
    uvs                   = new Float32Array(uvs)
  }
  
  // link geometry buffers
  
  //vertics, indices
  vertex_buffer = gl.createBuffer()
  //gl.bindBuffer(gl.ARRAY_BUFFER, vertex_buffer)
  //gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
  //gl.bindBuffer(gl.ARRAY_BUFFER, null)
  vIndices = new Uint32Array( Array(vertices.length/3).fill().map((v,i)=>i) )
  Vertex_Index_Buffer = gl.createBuffer()
  //gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, Vertex_Index_Buffer)
  //gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, vIndices, gl.STATIC_DRAW)
  //gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null)


  if(offsetX || offsetY || offsetZ){
    var a = []
    for(var i = 0; i < vertices.length; i+=3){
      a.push(offsetX, offsetY, offsetZ)
    }
    offsets = new Float32Array(a)
  }else{
    offsets = new Float32Array(Array(vertices.length).fill(0))
  }
  //offsets, indices
  offset_buffer = gl.createBuffer()
  //gl.bindBuffer(gl.ARRAY_BUFFER, offset_buffer)
  //gl.bufferData(gl.ARRAY_BUFFER, offsets, gl.STATIC_DRAW)
  //gl.bindBuffer(gl.ARRAY_BUFFER, null)
  oIndices = new Uint32Array( Array(offsets.length/3).fill().map((v,i)=>i) )
  Offset_Index_Buffer = gl.createBuffer()
  //gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, Offset_Index_Buffer)
  //gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, oIndices, gl.STATIC_DRAW)
  //gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null)

  
  //normals, indices
  normalVec_buffer = gl.createBuffer()
  //gl.bindBuffer(gl.ARRAY_BUFFER, normalVec_buffer)
  //gl.bufferData(gl.ARRAY_BUFFER, normalVecs, gl.STATIC_DRAW)
  //gl.bindBuffer(gl.ARRAY_BUFFER, null)
  nVecIndices = new Uint32Array( Array(normalVecs.length/3).fill().map((v,i)=>i) )
  NormalVec_Index_Buffer = gl.createBuffer()
  //gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, NormalVec_Index_Buffer)
  //gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, nVecIndices, gl.STATIC_DRAW)
  //gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null)
  
  //normals, indices (for flat shading)
  flatShadingNormalVec_buffer = gl.createBuffer()
  //gl.bindBuffer(gl.ARRAY_BUFFER, flatShadingNormalVec_buffer)
  //gl.bufferData(gl.ARRAY_BUFFER, flatShadingNormalVecs, gl.STATIC_DRAW)
  //gl.bindBuffer(gl.ARRAY_BUFFER, null)
  fsnVecIndices = new Uint32Array( Array(flatShadingNormalVecs.length/3).fill().map((v,i)=>i) )
  FlatShadingNormalVec_Index_Buffer = gl.createBuffer()
  //gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, FlatShadingNormalVec_Index_Buffer)
  //gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, fsnVecIndices, gl.STATIC_DRAW)
  //gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null)
  
  //normal lines for drawing, indices
  normal_buffer = gl.createBuffer()
  //gl.bindBuffer(gl.ARRAY_BUFFER, normal_buffer)
  //gl.bufferData(gl.ARRAY_BUFFER, normals, gl.STATIC_DRAW)
  //gl.bindBuffer(gl.ARRAY_BUFFER, null)
  nIndices = new Uint32Array( Array(normals.length/3).fill().map((v,i)=>i) )
  Normal_Index_Buffer = gl.createBuffer()
  //gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, Normal_Index_Buffer)
  //gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, nIndices, gl.STATIC_DRAW)
  //gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null)

  //uvs, indices
  uv_buffer = gl.createBuffer()
  //gl.bindBuffer(gl.ARRAY_BUFFER, uv_buffer)
  //gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW)
  //gl.bindBuffer(gl.ARRAY_BUFFER, null)
  uvIndices = new Uint32Array( Array(uvs.length/2).fill().map((v,i)=>i) )
  UV_Index_Buffer = gl.createBuffer()
  //gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, UV_Index_Buffer)
  //gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, uvIndices, gl.STATIC_DRAW)
  //gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null)

  if(equirectangular == -1) equirectangular = false
  if(equirectangularHeightmap == -1) equirectangularHeightmap = false


  var updateGeometry = {
    x, y, z, rows, cols,
    roll, pitch, yaw, color, colorMix,
    size, subs, name, url, averageNormals,
    showNormals, exportShape, downloadShape,
    shapeType: isParticle ? 'particles' :
      (isLine ? 'lines' : shapeType), normalAssocs,
    sphereize, equirectangular, flipNormals,
    vertices, normals, normalVecs, uvs, offsets,
    offset_buffer, Offset_Index_Buffer, cullFace,
    vertex_buffer, Vertex_Index_Buffer,
    normal_buffer, Normal_Index_Buffer, muted,
    normalVec_buffer, NormalVec_Index_Buffer,
    nVecIndices, uv_buffer, UV_Index_Buffer, syncNormals,
    oIndices, vIndices, nIndices, uvIndices, map, omap,
    textureMode, isSprite, isLight, playbackSpeed,
    disableDepthTest, lum, alpha, involveCache, video,
    renderer, isParticle, isLine, penumbra, wireframe,
    canvasTexture, canvasTextureMix, showBounding,
    boundingColor, heightMap, heightMapIntensity,
    glow, glowColor, glowAlpha, glowIncludeShape,
    glowRadius, glowResolution, glowRenderTarget,
    heightMapIsCanvas, equirectangularHeightmap,
    flipX, flipY, flipZ, isFromZip, rotationMode,
    mapIsDataArray, dataArrayFormat, maxHeightmap,
    dataArrayWidth, dataArrayHeight, preComputeNormalAssocs,
    heightmapIsDataArray, heightmapDataArrayFormat,
    heightmapDataArrayWidth, heightmapDataArrayHeight,
    rebindTextures, exportAsOBJ, downloadAsOBJ,
    resolved, isShapeArray, shapeArrayIsSprite,
    overrideSpriteShapeArrayOrientation,
    flatShadingNormalVecs, fsnVecIndices, partitions,
    flatShadingNormalVec_buffer, scaleUVX, scaleUVY,
    FlatShadingNormalVec_Index_Buffer, fsnvstate,
    nstate, vstate, nvstate, shapeData, stride,
    oUvs, oScaleUVX, oScaleUVY, isPartitioned,
    partitionSize, partitionRadius, oCamX, oCamY, oCamZ,
    oCamRoll, oCamPitch, oCamYaw, closePath
  }
  
  
  Object.keys(updateGeometry).forEach((key, idx) => {
    geometry[key] = updateGeometry[key]
  })
  
  if(partitionSize != 1e5) InitPartitioning(geometry)
  
  if(geometry.shapeType == 'particles' || isParticle ||
     geometry.shapeType == 'lines' || isLine) {
    await renderer.alphaShader.ConnectGeometry(geometry)
  }else{
    if(shapeType == 'point light' || shapeType == 'sprite'){
      if(typeof geoOptions.color == 'undefined'){
        geometry.color = 0xaaaaaa
      }
      if(shapeType == 'point light'){
        geometry.pointLightID = renderer.pointLights.length
        renderer.pointLights.push(geometry)
      }
    }
    await renderer.nullShader.ConnectGeometry(geometry)
  }
  
  if(geometry.syncNormals) SyncNormals(geometry, averageNormals, flipNormals)

  if(geometry.downloadShape && !isFromZip) {
    setTimeout(()=>{
      DownloadCustomShape(geometry)
    }, 0)
  }
  if(geometry.downloadAsOBJ && !isFromZip) {
    setTimeout(()=>{
      DownloadAsOBJ(geometry)
    }, 0)
  }

  return geometry
}

const GenericPopup = async (msg='', isPrompt=false, callback=()=>{},
                             width=400, height= 300) => {
  var popup = document.createElement('div')
  popup.className = 'genericPopup'
  popup.style.position = 'fixed'
  popup.style.zIndex = 100000
  popup.style.left = '50%'
  popup.style.top = '50%'
  popup.style.transform = 'translate(-50%, -50%)'
  popup.style.background = '#0008'
  popup.style.padding = '20px'
  popup.style.width = `${width}px`
  popup.style.height = `${height}px`
  popup.style.border = '1px solid #fff4'
  popup.style.borderRadius = '5px'
  popup.style.fontFamily = 'monospace'
  popup.style.fontSize = '20px'
  popup.style.color = '#fff'
  var titleEl = document.createElement('div')
  titleEl.style.fontSize = '24px'
  titleEl.style.color = '#0f8c'
  titleEl.innerHTML = msg
  popup.appendChild(titleEl)
  if(isPrompt){
    var OKButton = document.createElement('button')
    OKButton.onclick = () => {
      callback()
      popup.remove()
    }
    OKButton.style.border = 'none'
    OKButton.style.padding = '3px'
    OKButton.style.cursor = 'pointer'
    OKButton.fontSize = '20px'
    OKButton.style.borderRadius = '10px'
    OKButton.style.margin = '10px'
    OKButton.style.background = '#faa'
    OKButton.style.minWidth = '100px'
    OKButton.innerHTML = 'SURE!'
    popup.appendChild(OKButton)
  }
  var closeButton = document.createElement('button')
  closeButton.onclick = () => popup.remove()
  closeButton.style.border = 'none'
  closeButton.style.padding = '3px'
  closeButton.style.cursor = 'pointer'
  closeButton.fontSize = '20px'
  closeButton.style.borderRadius = '10px'
  closeButton.style.margin = '10px'
  closeButton.style.background = '#faa'
  closeButton.style.minWidth = '100px'
  closeButton.innerHTML = 'close'
  popup.appendChild(closeButton)
  document.body.appendChild(popup)
}

const ImageToPo2 = image => {
  let ret = image
  if ( !(IsPowerOf2(image.width) && IsPowerOf2(image.height)) ) {
    let tCan = document.createElement('canvas')
    let tCtx = tCan.getContext('2d', {imageSmoothingEnabled: true})
    let r = 8
    let tsize=0
    let mdif = 6e6
    let d, j
    let h = Math.hypot(image.width, image.height)
    for(let i = 0; i<16; i++){
      if((d=Math.abs(tsize-h)) < mdif){
        mdif = d
        tsize = r * 2**i
        j=i
      }
    }
    tsize -= r * 2**(j-1)
    tCan.width  = tsize
    tCan.height = tsize
    tCtx.drawImage(image, 0, 0, tCan.width, tCan.height)
    ret = new Image()
    //ret.src = tCan.toDataURL()
    ret = tCan
  }
  return ret
}

const VideoToImage = video => {
  if(typeof video != 'undefined'){
    
    let tgtWidth
    let tgtHeight
    
    if(scratchCanvas.width != video.videoWidth ||
       scratchCanvas.height != video.videoHeight){
       tgtWidth = video.videoWidth
       tgtHeight = video.videoHeight
    }else{
       tgtWidth = scratchCanvas.width
       tgtHeight= scratchCanvas.height
    }

    if ( !(IsPowerOf2(tgtWidth) && IsPowerOf2(tgtHeight)) ) {
      let r = 8
      let tsize=0
      let mdif = 6e6
      let d, j
      let h = Math.hypot(tgtWidth, tgtHeight)
      for(let i = 0; i<12; i++){
        if((d=Math.abs(tsize-h)) < mdif){
          mdif = d
          tsize = r * 2**i
          j=i
        }
      }
      tsize -= r * 2**(j-1)
      tsize = Math.min(512, tsize)
      tgtWidth = tsize / 1
      tgtHeight = tsize / 1
    }

    if(scratchCanvas.width != tgtWidth ||
         scratchCanvas.width != tgtHeight){
      scratchCanvas.width  = tgtWidth
      scratchCanvas.height = tgtHeight
    }
    sctx.drawImage(video, 0, 0, tgtWidth, tgtHeight)
  }else{
    scratchCanvas.width  = 1
    scratchCanvas.height = 1
  }
  return scratchCanvas
}

const InitPartitioning = geometry => {
  var g = geometry
  var ax=0, ay=0, az=0, ct=0
  var minX = 1e6
  var minY = 1e6
  var minZ = 1e6
  var maxX = -1e6
  var maxY = -1e6
  var maxZ = -1e6
  var x = 0, y = 0, z = 0
  for(var i = 0; i < g.vertices.length; i+=9){
    for(var m = 0; m < 3; m++){
      x = g.vertices[i+0+m*3]
      y = g.vertices[i+1+m*3]
      z = g.vertices[i+2+m*3]
      if(x < minX) minX = x
      if(y < minY) minY = y
      if(z < minZ) minZ = z
      if(x > maxX) maxX = x
      if(y > maxY) maxY = y
      if(z > maxZ) maxZ = z
    }
  }
  var ctX = ((maxX-minX) / g.partitionSize | 0) + 1
  var ctY = ((maxY-minY) / g.partitionSize | 0) + 1
  var ctZ = ((maxZ-minZ) / g.partitionSize | 0) + 1
  g.partitions = {
    ctX, ctY, ctZ,
    minX, maxX,
    minY, maxY,
    minZ, maxZ,
    parts: Array(ctX*ctY*ctZ).fill().map((v, i) => {
      return {
        cx: 0,
        cy: 0,
        cz: 0,
        vertices: [],
        uvs: [],
        normals: [],
        normalVecs: [],
        offsets: [],
        flatShadingNormalVecs: [],
      }
    })
  }
  
  for(var i = 0; i < g.vertices.length; i+=9){
    ax = 0
    ay = 0
    az = 0
    ct = 0
    for(var m = 0; m < 3; m++){
      ax += g.vertices[i+0+m*3]
      ay += g.vertices[i+1+m*3]
      az += g.vertices[i+2+m*3]
      ct++
    }
    ax /= ct
    ay /= ct
    az /= ct
    var px = ((ax - minX) / g.partitionSize | 0)
    var py = ((ay - minY) / g.partitionSize | 0)
    var pz = ((az - minZ) / g.partitionSize | 0)
    var part = px + py * ctX + pz * ctX * ctY
    g.partitions.parts[part].cx = ax
    g.partitions.parts[part].cy = ay
    g.partitions.parts[part].cz = az
    for(var m = 0; m<9; m++){
      g.partitions.parts[part].vertices.push(g.vertices[i+m])
      g.partitions.parts[part].flatShadingNormalVecs.push(g.flatShadingNormalVecs[i+m])
      g.partitions.parts[part].normalVecs.push(g.normalVecs[i+m])
      g.partitions.parts[part].offsets.push(g.offsets[i+m])
      g.partitions.parts[part].normals.push(g.normals[(i+m)*2])
      g.partitions.parts[part].normals.push(g.normals[(i+m)*2+9])
    }
    for(var m = 0; m<6; m++){
      g.partitions.parts[part].uvs.push(g.uvs[i/3*2+m])
    }
    
    /*
    for(var m = 0; m < 3; m++){
      ax += g.vertices[i+0+m*3]
      ay += g.vertices[i+1+m*3]
      az += g.vertices[i+2+m*3]
      ct++
    }
    ax /= ct
    ay /= ct
    az /= ct
    
    for(var m = 0; m < 3; m++){
      for(var k = 0; k < 3; k++){
        var idx = i+m*3+k
        var px = (ax+(maxX-minX)/2)/g.partitionSize | 0
        var py = (ay+(maxY-minY)/2)/g.partitionSize | 0
        var pz = (az+(maxZ-minZ)/2)/g.partitionSize | 0
        var part = px + py * ctX + pz * ctX * ctY
        g.partitions.parts[part].vertices.push(g.vertices[idx])
        g.partitions.parts[part].uvs.push(g.uvs[idx])
        g.partitions.parts[part].normalVecs.push(g.normalVecs[idx])
        g.partitions.parts[part].normals.push(g.normals[i*2+m*6+k*2])
        g.partitions.parts[part].normals.push(g.normals[i*2+m*6+k*2+3])
      }
    }
    */
  }
  geometry.isPartitioned = true
}  

const BindImage = (gl, resource, binding, textureMode='image', tval=-1, geometry={}, involveCache = true) => {
  let texImage
  //console.log(geometry.name, resource, binding, textureMode, tval, geometry, involveCache)
  switch(textureMode){
    case 'canvas': case 'heightImage':
      texImage = resource
    break
    case 'dataArray':
      texImage = geometry.map
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    break
    case 'heightmapDataArray':
      texImage = geometry.heightMap
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    break
    case 'video':
      if(involveCache && (cacheItem=cache.texImages.filter(v=>v.url==geometry.map && tval != -1 && v.tVal == tval)).length){
        console.log('found video texture in cache... using it')
        texImage = cacheItem[0].texImage
      }else{
        texImage = VideoToImage(resource)
        if(tval == -1){
          cache.texImages.push({
            url: geometry.map,
            tval,
            texImage
          })
        }
      }
    break
    case 'image':
      if(involveCache && (cacheItem = cache.texImages.filter(v=>v.url==geometry.map)).length){
        console.log('found image texture in cache... using it')
        texImage = cacheItem[0].texImage
      }else{
        texImage = ImageToPo2(resource)
        if(tval == -1){
          cache.texImages.push({
            url: geometry.map,
            tval,
            texImage
          })
        }
      }
    break
    default:
    break
  }
  //gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, binding)
  if(textureMode == 'dataArray'){
    if(typeof geometry.dataArrayFormat != 'undefined'){
      gl.texImage2D(gl.TEXTURE_2D,
        0,                        //level
        geometry.dataArrayFormat, // internalFormat
        geometry.dataArrayWidth,  // width
        geometry.dataArrayHeight, // height
        0,                        // border
        geometry.dataArrayFormat, // format
        gl.UNSIGNED_BYTE,         // type
        new Uint8Array(texImage)  // data
      )
    }
  }else if(textureMode == 'heightmapDataArray'){
    if(typeof geometry.heightmapDataArrayFormat != 'undefined'){
      gl.texImage2D(gl.TEXTURE_2D,
        0,                        //level
        geometry.heightmapDataArrayFormat, // internalFormat
        geometry.heightmapDataArrayWidth,  // width
        geometry.heightmapDataArrayHeight, // height
        0,                        // border
        geometry.heightmapDataArrayFormat, // format
        gl.UNSIGNED_BYTE,         // type
        new Uint8Array(texImage)  // data
      )
    }
  }else{
    if(typeof texImage != 'undefined' && texImage.width && texImage.height){
      gl.bindTexture(gl.TEXTURE_2D, binding)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texImage)
    }
  }
  //gl.generateMipmap(gl.TEXTURE_2D)
  
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    if(geometry.flatShading) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  
  //gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  //gl.activeTexture(gl.TEXTURE0)
}

const ComputeNormalAssocs = geometry => {
  // pre-compute coincidental normals for averaging
  var vertices = geometry.vertices
  geometry.preComputeNormalAssocs = true
  geometry.normalAssocs = []
  for(var i = 0; i < vertices.length; i+=3){
    var X1 = vertices[i+0]
    var Y1 = vertices[i+1]
    var Z1 = vertices[i+2]
    var a = []
    for(var j = 0; j < vertices.length; j+=3){
      var X2 = vertices[j+0]
      var Y2 = vertices[j+1]
      var Z2 = vertices[j+2]
      
      if(Math.hypot(X1-X2, Y1-Y2, Z1-Z2) < .001){
        a.push(j)
      }
    }
    geometry.normalAssocs.push(a)
  }
}

const SyncNormals = (shape, averageNormals=true, flipNormals=false,
                       autoFlip=false, cx = 0, cy = 0, cz = 0) => {
  var X1, Y1, Z1, X2, Y2, Z2, X3, Y3, Z3, n
  var nrms = []
  // populate normals/normalVecs/uvs if needed
  if(typeof shape.normals == 'undefined' ||
       shape.normals.length != shape.vertices.length * 2) {
    shape.normals = Array(shape.vertices.length*2).fill(0)
  }
  if(typeof shape.normalVecs == 'undefined' ||
       shape.normalVecs.length != shape.vertices.length) {
    shape.normalVecs = Array(shape.vertices.length).fill(0)
  }
  if(typeof shape.flatShadingNormalVecs == 'undefined' ||
       shape.flatShadingNormalVecs.length != shape.vertices.length) {
    shape.flatShadingNormalVecs = Array(shape.vertices.length).fill(0)
  }
  if(typeof shape.uvs == 'undefined' ||
       shape.uvs.length != shape.vertices.length/3*2) {
    shape.uvs = Array(shape.vertices.length/3*2).fill(0)
  }
  //////
  for(var i = 0; i < shape.vertices.length; i+=9){
    X1 = shape.vertices[i+0]
    Y1 = shape.vertices[i+1]
    Z1 = shape.vertices[i+2]
    X2 = shape.vertices[i+3]
    Y2 = shape.vertices[i+4]
    Z2 = shape.vertices[i+5]
    X3 = shape.vertices[i+6]
    Y3 = shape.vertices[i+7]
    Z3 = shape.vertices[i+8]
    n = Normal([[X1, Y1, Z1],
                [X2, Y2, Z2],
                [X3, Y3, Z3]], autoFlip, cx, cy, cz)
    nrms.push(n)
  }
  var fn = flipNormals ? 1 : -1
  nrms.map((nrm, idx) => {
    for(var m = 0; m<3; m++){
      shape.normals[idx*18+m*6+0] = shape.vertices[idx*9+m*3+0]
      shape.normals[idx*18+m*6+1] = shape.vertices[idx*9+m*3+1]
      shape.normals[idx*18+m*6+2] = shape.vertices[idx*9+m*3+2]
      shape.normals[idx*18+m*6+3] = shape.vertices[idx*9+m*3+0] + (nrm[3] - nrm[0]) * fn
      shape.normals[idx*18+m*6+4] = shape.vertices[idx*9+m*3+1] + (nrm[4] - nrm[1]) * fn
      shape.normals[idx*18+m*6+5] = shape.vertices[idx*9+m*3+2] + (nrm[5] - nrm[2]) * fn
      shape.flatShadingNormalVecs[idx*9+m*3+0] = shape.normalVecs[idx*9+m*3+0] = (nrm[3] - nrm[0]) * fn
      shape.flatShadingNormalVecs[idx*9+m*3+1] = shape.normalVecs[idx*9+m*3+1] = (nrm[4] - nrm[1]) * fn
      shape.flatShadingNormalVecs[idx*9+m*3+2] = shape.normalVecs[idx*9+m*3+2] = (nrm[5] - nrm[2]) * fn
    }
  })
  if(averageNormals){
    if(typeof shape.normalAssocs == 'undefined' ||
     shape.normalAssocs.length != shape.vertices.length/3|0) {
       console.log('generating normal assocs')
      ComputeNormalAssocs(shape)
    }
    var tNormalVecs = structuredClone(shape.normalVecs)
    for(var i = 0; i < shape.normalVecs.length; i += 3){
      var idx = i/3, ct=0
      var a = [0,0,0]
      shape.normalAssocs[idx].forEach(id =>{
        ct++
        for(var m = 0; m < 3; m++) a[m] += tNormalVecs[id+m]
      })
      for(var m = 0; m < 3; m++) {
        shape.normalVecs[i+m] = a[m] /= 3
        shape.normals[i*2+m] = shape.vertices[i+m]
        shape.normals[i*2+m+3] = shape.vertices[i+m] + a[m]
      }
    }
  }
}

const GetShaderCoord = (vx, vy, vz, geometry, renderer,
                        nx=0, ny=0, nz=0, uvx=0, uvy=0,
                        equirectangularPlugin=false, omitSplitCheck=true,
                        splitCheckPass=0) => {
  var X, Y, Z, ar
  vy *= -1
  if(geometry.heightMap && SHMdata.length){
    var uvi
    if(geometry.equirectangularHeightmap){
      var p, p1, p2
      var hvx = vx
      var hvy = vy
      var hvz = vz
      var dist = Math.hypot(hvx, hvy, hvz)
      p = Math.atan2(hvx, hvz)
      p1 = p / Math.PI / 2;
      p2 = Math.acos(hvy / (Math.hypot(hvx, hvy, hvz)+.00001)) / Math.PI;
      uvi = [p1, p2];
    } else {
      uvi = [uvx, uvy];
    }

    var idx     = (((scratchHeightMap.width * uvi[0]) | 0) + ((scratchHeightMap.height * scratchHeightMap.width * uvi[1]) | 0)) * 4
    var red     = SHMdata[idx+0] / 256
    var green   = SHMdata[idx+1] / 256
    var blue    = SHMdata[idx+2] / 256
    //var alpha = SHMdata[idx+3] / 256
    
    
    var lum = Math.min(geometry.maxHeightmap, ((red + green + blue) / 3) * (geometry.heightMapIntensity) / 2)
    vx += nx * lum
    vy += ny * lum
    vz += nz * lum
  }
  
  vy *= -1
  
  if(!(geometry.isLight || geometry.isSprite ||
       (geometry.shapeArrayIsSprite &&
        !overrideSpriteShapeArrayOrientation))){
    ar = R_ryp(vx, vy, vz, {
      roll:  geometry.roll * (geometry.isParticle || geometry.isLine ? 1: 1) + .0001,
      pitch: geometry.pitch * (geometry.isParticle || geometry.isLine ? 1: 1),
      yaw:   geometry.yaw * (geometry.isParticle || geometry.isLine? 1: 1),
    }, false)
    vx = -ar[0]
    vy = ar[1]
    vz = -ar[2]  * (geometry.isParticle || geometry.isLine ? 1: 1)
  }

  if(geometry.isLight || geometry.isSprite ||
     (geometry.shapeArrayIsSprite &&
      !overrideSpriteShapeArrayOrientation)){
    ar = R_pyr(vx, vy, vz, {
      roll:  renderer.roll * (renderer.cameraMode.toLowerCase() == 'fps' ? -1 : 1),
      pitch: -renderer.pitch * (renderer.cameraMode.toLowerCase() == 'fps' ? -1 : 1),
      yaw:  -renderer.yaw,
    }, false)
    vx = ar[0]
    vy = ar[1]
    vz = ar[2]
  }

  var cpx = renderer.x - renderer.offsetX
  var cpy = renderer.y - renderer.offsetY
  var cpz = renderer.z - renderer.offsetZ

  vx += -geometry.x
  vy += geometry.y
  vz += -geometry.z * (geometry.isParticle || geometry.isLine ? -1: 1)
  var posx, posy, posz
  if(renderer.cameraMode.toLowerCase() == 'fps'){
    vx += -cpx
    vy += cpy
    vz += -cpz
    
    ar = R_ryp(vx, vy, vz, {
      roll: renderer.roll,
      pitch: -renderer.pitch,
      yaw: renderer.yaw,
    }, false)
    vx = -ar[0]
    vy = -ar[1]
    vz = -ar[2]

    cpx = 0
    cpy = 0
    cpz = 0
  }else{
    ar = R_ryp(vx, vy, vz, {
      roll: -renderer.roll * (geometry.isParticle || geometry.isLine ? 1: 1),
      pitch: renderer.pitch * (geometry.isParticle || geometry.isLine ? 1: 1),
      yaw: renderer.yaw * (geometry.isParticle || geometry.isLine ? 1: 1),
    }, false)
    vx = -ar[0] * (geometry.isParticle || geometry.isLine ? 1: 1)
    vy = -ar[1] * (geometry.isParticle || geometry.isLine ? 1: 1)
    vz = -ar[2] * (geometry.isParticle || geometry.isLine ? 1: 1)
  }
  
  posx = vx
  posy = vy
  posz = vz
  
  var skip = false
  
  if(equirectangularPlugin){
    //posx += renderer.x
    //posy -= renderer.y
    X = posx + cpx
    Y = posy - cpy
    Z = posz + cpz
    var dist = Math.hypot(X, Y, Z)
    var p1, d
    if(!omitSplitCheck){
      if(splitCheckPass == 0){
        p = Math.atan2(X, Z) + Math.PI/2
        d = Math.hypot(X, Z)
        X = S(p) * d
        Z = C(p) * d
        p1 = ((Math.atan2(X, Z) / Math.PI + 2) % 2 ) - 1
        skip = p1 <= -1
        p1 += .5;
      }else{
        p = Math.atan2(X, Z) - Math.PI/2
        d = Math.hypot(X, Z)
        X = S(p) * d
        Z = C(p) * d
        p1 = ((Math.atan2(X, Z) / Math.PI + 2) % 2 ) - 1
        skip = p1 >= 1
        p1 -= .5;
      }
    }else{
      p1 = Math.atan2(X, Z) / Math.PI
    }
    
    var p2 = -(Math.acos(Y / (dist + .0001)) / Math.PI * 2.0 - 1.0)
    return skip ? false : [renderer.width  / 2 + p1 * renderer.width / 2,
                           renderer.height / 2 + p2 * renderer.height / 2,
                           dist]
  }else{
    vx += cpx
    vy -= cpy
    vz -= cpz
    
    var fov = renderer.fov
    var camz = cpz / 1e3 * fov +cpz
    Z = vz + camz
    if(Z>0){
      X =  (renderer.width / 2 + vx / Z * fov / 2)
      Y =  (renderer.height / 2 + vy / Z * fov / 2)
      return [X, Y, Z]
    }
    return false
  }
}

const ShowBounding = (shape, renderer, draw=true,
                      equirectangularPlugin=-1,
                      omitSplitCheck=true, splitCheckPass=0,
                      lw = 10) => {
                        
  if(equirectangularPlugin == -1){
    equirectangularPlugin = renderer.equirectangularPlugin
  }
  
  if(shape.isLight) return [] // aesthetic issue with raw rectangles, not critical

  var X, Y, Z
  
  var X1, Y1, X2, Y2, X3, Y3, X4, Y4
  var p, d, a, b, maxp, tidx, tpart, mind, p3
  var memo=[]
  var pts = []
  const recurse = (ar, idx, oidx=-1, op=9) => {
    if(oidx == idx) return
    oidx = idx
    memo.push(idx)
    
    X1 = ar[idx][0]
    Y1 = ar[idx][1]
    
    maxp = tidx = -9
    ar.map((v, i) =>{
      if(i!=idx){
        for(var m = 4; m--; ){
          X2 = ar[i][0] + S(p3=Math.PI*2/4*m+Math.PI/4) * .001
          Y2 = ar[i][1] + C(p3) * .001
          if((p = Math.atan2(Y2-Y1, X1-X2)) > maxp && p < op){
            maxp = p
            tidx = i
          }
        }
      }
    })
    
    if(tidx == -9) return
    if(draw) pts.push(ar[tidx])
    recurse(ar, tidx, oidx, maxp)
  }

  var a     = [], b, p, ox=-1, oy=1e6, ax, ay, nx, ny, nz, uvx, uvy
  var sd    = 3 //shape.isLine ? 6 : 3
  var dset  = shape.shader.datasets[shape.datasetIdx]

  if(shape.heightMap){
    if(shape.heightTextureMode == 'video') {
      scratchHeightMap.width  = dset.heightResource.videoWidth / 2
      scratchHeightMap.height = dset.heightResource.videoHeight / 2
    } else {
      scratchHeightMap.width  = dset.heightResource.width / 2
      scratchHeightMap.height = dset.heightResource.height / 2
    }
    SHMctx.drawImage(dset.heightResource, 0, 0, scratchHeightMap.width, scratchHeightMap.height)
    SHMdata = scratchHeightMap.width ? SHMctx.getImageData(0,0, scratchHeightMap.width, scratchHeightMap.height).data : []
  }
  
  for(var i=0; i<shape.vertices.length; i+=sd){
    if(shape.isLine ||
      (!shape.isLine && (shape.isParticle || !((i/sd|0)%3)))){
      ax = ay = 0
      //Overlay.ctx.beginPath()
      b = []
    }
    X = shape.vertices[i+0]
    Y = shape.vertices[i+1]
    Z = shape.vertices[i+2]
    nx = i+0 < shape.normalVecs.length ? shape.normalVecs[i+0] : 0
    ny = i+1 < shape.normalVecs.length ? shape.normalVecs[i+1] : 0
    nz = i+2 < shape.normalVecs.length ? shape.normalVecs[i+2] : 0
    var uidx = (i/sd | 0) * 2
    uvx = uidx+0 < shape.uvs.length ? shape.uvs[uidx+0] : 0
    uvy = uidx+1 < shape.uvs.length ? shape.uvs[uidx+1] : 0
    var ar = GetShaderCoord(X, Y, Z, shape, renderer,
                            nx, ny, nz, uvx, uvy,
                            equirectangularPlugin,
                            omitSplitCheck, splitCheckPass)
    if(ar){
      b.push( [ar[0], ar[1]])
      ax += ar[0]
      ay += ar[1]
      
      if(1||shape.isLine ||
         (!shape.isLine && (shape.isParticle || (i/sd|0)%3 == 2))){
        ax /= sd
        ay /= sd
        if(Math.hypot(ax-ox, ay-oy) > 3){
          ox = ax
          oy = ay
          a.push( b )
        }
      }
      //if(ar.length){
        //Overlay.ctx.lineTo(...ar)
        //if(false && i%9 == 6){  // show wireframe [disabled]
          //Overlay.ctx.closePath()
          //Overlay.ctx.lineWidth = 50 / (1 + Z)
          //Overlay.ctx.strokeStyle = '#f004'
          //Overlay.ctx.stroke()
          //Overlay.ctx.lineWidth =1
          //Overlay.ctx.strokeStyle = '#f00'
          //Overlay.ctx.stroke()
        //}
      //}
    }
  }
  
  if(shape.isParticle || shape.isLine){
    var X1, Y1
    b = []
    a.map((triangle, idx) => {
      X1 = triangle[0][0]
      Y1 = triangle[0][1]
      if(!b.filter(v=>v[0]==X1&&v[1]==Y1).length) {
        b.push( [X1,Y1] )
      }
    })
  }else{
    var X1, Y1, X2, Y2, X3, Y3, X4, Y4
    b = []
    a.map((triangle, idx) => {
      if(triangle.length > 2){
        X1 = triangle[0][0]
        Y1 = triangle[0][1]
        X2 = triangle[1][0]
        Y2 = triangle[1][1]
        X3 = triangle[2][0]
        Y3 = triangle[2][1]
        if(!b.filter(v=>v[0]==X1&&v[1]==Y1).length) {
          b.push( [X1,Y1] )
        }
        if(!b.filter(v=>v[0]==X2&&v[1]==Y2).length) {
          b.push( [X2,Y2] )
        }
        if(!b.filter(v=>v[0]==X3&&v[1]==Y3).length) {
          b.push( [X3,Y3] )
        }
      }
    })
  }
  var miny = 6e6, midx = -1
  b.map((v, i) => {
    if(v[1] <= miny){
      midx = i
      miny = v[1]
    }
  })
  
  var l
  if(b.length){
    //Overlay.ctx.lineTo(...b[midx])
    recurse(b, midx)
    if(draw) {
      var rgb = RGBFromHex(shape.boundingColor)
      Overlay.ctx.strokeStyle = `rgba(${rgb[0]*256},${rgb[1]*256},${rgb[2]*256},.5)`
      Overlay.ctx.globalAlpha = 1
      Overlay.ctx.beginPath()
      pts.map((v, i) => {
        Overlay.ctx.lineWidth = lw
        var lx1 = pts[i][0]
        var ly1 = pts[i][1]
        var lx2 = pts[l=(i+1)%pts.length][0]
        var ly2 = pts[l][1]
        if(omitSplitCheck){
          //Overlay.ctx.moveTo(lx1, ly1)
          Overlay.ctx.lineTo(lx2, ly2)
        }else{
          if(splitCheckPass == 0){
            if(lx1 >= Overlay.width/2 - Overlay.width/8 &&
               lx1 < Overlay.width + Overlay.width/8 &&
               lx2 >= Overlay.width/2 - Overlay.width/8 &&
               lx2 < Overlay.width + Overlay.width/8){
              Overlay.ctx.moveTo(lx1, ly1)
              Overlay.ctx.lineTo(lx2, ly2)
             }
          }else{
            if(lx1 <= Overlay.width/2 + Overlay.width/8 &&
               lx1 > -Overlay.width/8 &&
               lx2 <= Overlay.width/2 + Overlay.width/8 &&
               lx2 > -Overlay.width/8){
              Overlay.ctx.moveTo(lx1, ly1)
              Overlay.ctx.lineTo(lx2, ly2)
             }
          }
        }
      })
      Overlay.ctx.closePath()
      Overlay.ctx.stroke()
    }
  }
  
  return memo.map(idx => [
    b[idx][0], b[idx][1]
  ])
}

const AverageNormals = (verts, normals, shapeType, normalVecs=[],
                        flipNormals=false, flatShadingNormalVecs=[]) => {
  var nrmls = []
  var isPolyhedron = IsPolyhedron(shapeType)
  // expects triangles
  var n, fn = flipNormals ? -1 : 1
  for(var i = 0; i<verts.length; i+=3){
    if(!(i%9)){
      n = Normal([
        [verts[i+0],verts[i+1],verts[i+2]],
        [verts[i+3],verts[i+4],verts[i+5]],
        [verts[i+6],verts[i+7],verts[i+8]]
      ], isPolyhedron)
    }
    nrmls[i*2+0] = verts[i+0]
    nrmls[i*2+1] = verts[i+1]
    nrmls[i*2+2] = verts[i+2]
    nrmls[i*2+3] = verts[i+0] - (n[3] - n[0])
    nrmls[i*2+4] = verts[i+1] - (n[4] - n[1])
    nrmls[i*2+5] = verts[i+2] - (n[5] - n[2])
  }
  
  var ret = []
  var modSrc = structuredClone(nrmls)
  var a, ct, ax, ay, az
  var X1a, Y1a, Z1a, X2a, Y2a, Z2a
  var X1b, Y1b, Z1b, X2b, Y2b, Z2b
  for(var i=0; i<nrmls.length; i+=6){
    X1a = nrmls[i+0]
    Y1a = nrmls[i+1]
    Z1a = nrmls[i+2]
    X2a = nrmls[i+3]
    Y2a = nrmls[i+4]
    Z2a = nrmls[i+5]
    ax = X2a
    ay = Y2a
    az = Z2a
    ct = 1
    for(var j=0; j<nrmls.length; j+=6){
      if(j!=i){
        X1b = nrmls[j+0]
        Y1b = nrmls[j+1]
        Z1b = nrmls[j+2]
        X2b = nrmls[j+3]
        Y2b = nrmls[j+4]
        Z2b = nrmls[j+5]
        if(Math.hypot(X1a - X1b, Y1a - Y1b, Z1a - Z1b) < .01){
          ax += X2b
          ay += Y2b
          az += Z2b
          ct++
        }
      }
    }
    modSrc[i+3] = ax /= ct
    modSrc[i+4] = ay /= ct
    modSrc[i+5] = az /= ct
  }
  nrmls = modSrc
  fn *= shapeType == 'cylinder' ||
        shapeType == 'torus' ||
        shapeType == 'torus knot' ? -1 : 1
  for(var i = 0; i < nrmls.length; i += 6){
    normals[i+0] = nrmls[i+0]
    normals[i+1] = nrmls[i+1]
    normals[i+2] = nrmls[i+2]
    var nx = (nrmls[i+3]-nrmls[i+0]) * fn
    var ny = (nrmls[i+4]-nrmls[i+1]) * fn
    var nz = (nrmls[i+5]-nrmls[i+2]) * fn
    normals[i+3] = nrmls[i+0] + nx
    normals[i+4] = nrmls[i+1] + ny
    normals[i+5] = nrmls[i+2] + nz
    var j = i/2
    normalVecs[j+0] = nx
    normalVecs[j+1] = ny
    normalVecs[j+2] = nz
  }
}

const BasicShader = async (renderer, options=[]) => {
  
  const gl = renderer.gl
  var program
  
  var dataset = {
    iURL: null,
    locT: null,
    locUv: null,
    locFov: null,
    program: null,
    heightMapURL: null,
    optionalUniforms: [],
    optionalAttributes: [],
    optionalLighting: [],
  }
  
  await options.map(option => {
    Object.keys(option).forEach((key, idx) => {
      switch(key.toLowerCase()){
        case 'lighting':
          switch(option[key].type.toLowerCase()){
            case 'ambientlight': 
              if(typeof option[key]?.enabled == 'undefined' ||
                 !!option[key].enabled){
                var lightingOption = {
                  name: option[key].type,
                  value: typeof option[key].value == 'undefined' ?
                          renderer.ambientLight : option[key].value,
                }
                dataset.optionalLighting.push( lightingOption )
              }
            break
            default:
            break
          }
        break
        case 'attribute':
          switch(option[key].type.toLowerCase()){
            case 'custom':
              if(typeof option[key]?.enabled == 'undefined' || !!option[key].enabled){
                var attributeOption = {
                  name: option[key].type,
                  attributeName: typeof option[key].name == 'undefined' ?
                                 '' : option[key].name,
                  loc:  '',
                  buffer: '',
                  indexBuffer: '',
                  Indices: '',
                  stride: typeof option[key].stride == 'undefined' ?
                                         3 : option[key].stride,
                  value:  typeof option[key].value == 'undefined' ?
                                         0 : option[key].value,
                  dataType: typeof option[key].dataType == 'undefined' ?
                                         gl.FLOAT :
                                         option[key].dataType,
                  normalized: typeof option[key].normalized == 'undefined' ?
                                         false : option[key].normalized,
                  vertDeclaration:     typeof option[key].vertDeclaration == 'undefined' ? `` : option[key].vertDeclaration,
                  vertCode:            typeof option[key].vertCode == 'undefined' ? `` : option[key].vertCode,
                  fragDeclaration:     typeof option[key].fragDeclaration == 'undefined' ? `` : option[key].fragDeclaration,
                  fragCode:            typeof option[key].fragCode == 'undefined' ? `` : option[key].fragCode,
                }

                dataset.optionalAttributes.push( attributeOption )
              }
            break
          }
        break
        case 'uniform':
          switch(option[key].type.toLowerCase()){
            case 'custom':
              if(typeof option[key]?.enabled == 'undefined' || !!option[key].enabled){
                var uniformOption = {
                  name:                option[key].type,
                  enabled:             typeof option[key].enabled== 'undefined' ?  true : !!option[key].enabled,
                  playbackSpeed:       typeof option[key].playbackSpeed == 'undefined' ?
                                         1 : option[key].playbackSpeed,
                  uniformName:         typeof option[key].name == 'undefined' ?
                                         '' : option[key].name,
                  involveCache:        typeof option[key].involveCache == 'undefined' ?
                                         true : option[key].involveCache,
                  muted:               typeof option[key].muted == 'undefined' ?
                                         true : option[key].muted,
                  map:                 option[key].map,
                  loc:                 '',
                  value:               typeof option[key].value == 'undefined' ?
                                         0 : option[key].value,
                  flatShading:         typeof option[key].flatShading == 'undefined' ?
                                         false : option[key].flatShading,
                  dataType:            typeof option[key].dataType == 'undefined' ?
                                         'uniform1f' : option[key].dataType,
                  vertDeclaration:     typeof option[key].vertDeclaration == 'undefined' ?
                                         `` : option[key].vertDeclaration,
                  vertCode:            typeof option[key].vertCode == 'undefined' ?
                                         `` : option[key].vertCode,
                  fragDeclaration:     typeof option[key].fragDeclaration == 'undefined' ?
                                         `` : option[key].fragDeclaration,
                  fragCode:            typeof option[key].fragCode == 'undefined' ?
                                         `` : option[key].fragCode,
                }
                uniformOption.omap = uniformOption.map
                dataset.optionalUniforms.push( uniformOption )
              }
            break
            case 'fog':
              if(typeof option[key]?.enabled == 'undefined' ||
                 !!option[key].enabled){
                var uniformOption = {
                  name:                option[key].type,
                  enabled:             typeof option[key].enabled== 'undefined' ?  true : !!option[key].enabled,
                  loc:                 '',
                  value:               typeof option[key].value == 'undefined' ?
                                         .5 : option[key].value,
                  color:               typeof option[key].color == 'undefined' ?
                                         0x888888 : option[key].color,
                  dataType:            'uniform1f',
                  vertDeclaration:     ``,
                  vertCode:            ``,
                  fragDeclaration:     ``,
                  fragCode:            ``,
                }
                renderer.clearColor = uniformOption.color
                renderer.hasFog = true
                dataset.optionalUniforms.push( uniformOption )
              }
            break
            case 'reflection':
              if(typeof option[key]?.enabled == 'undefined' ||
                 !!option[key].enabled){
                var uniformOption = {
                  name:                option[key].type,
                  playbackSpeed:       typeof option[key].playbackSpeed == 'undefined' ? 1 : option[key].playbackSpeed,
                  enabled:             typeof option[key].enabled== 'undefined' ?  true : !!option[key].enabled,
                  canvasTexture:  typeof option[key].canvasTexture == 'undefined' ? '' : option[key].canvasTexture,
                  involveCache:        typeof option[key].involveCache == 'undefined' ? true : option[key].involveCache,
                  muted:               typeof option[key].muted == 'undefined' ?   true : option[key].muted,
                  map:                 option[key].map,
                  loc:                 '',
                  value:               typeof option[key].value == 'undefined' ?
                                         .5 : option[key].value,
                  flatShading:         typeof option[key].flatShading == 'undefined' ?
                                         false : option[key].flatShading,
                  flipReflections:     typeof option[key].flipReflections == 'undefined' ? 0 : option[key].flipReflections,
                  theta:               typeof option[key].theta == 'undefined' ?0:option[key].theta,
                  flatShadingUniform:  'refFlatShading',
                  dataType:            'uniform1f',
                  vertDeclaration:     `
                    varying vec3 refNV;
                    varying vec3 refCamPos;
                    uniform float refFlatShading;
                  `,
                  vertCode:            ` 

                    vec3 refcOri;
                    
                    if(cameraMode == 1.0) {
                      refcOri = vec3(camOri.x, camOri.y, camOri.z);
                    }else{
                      refcOri = -vec3(camOri.x, camOri.y, -camOri.z);
                    }
                    refNV = refFlatShading == 1.0 ? fsnVec : nVec;
                    if(cameraMode == 1.0){
                      refNV = Quat(refNV, vec3(refcOri.x, 0.0,0.0), 1.0);
                      refNV = Quat(refNV, vec3(0.0, refcOri.y, 0.0), 1.0);
                      refNV = Quat(refNV, vec3(0.0, 0.0, refcOri.z), 1.0);

                      refCamPos = -camPos;
                    }else{
                      refNV = Quat(refNV, vec3(refcOri.x, 0.0,0.0), 1.0);
                      refNV = Quat(refNV, vec3(0.0, refcOri.y, 0.0), 1.0);
                      refNV = Quat(refNV, vec3(0.0, 0.0, refcOri.z), 1.0);

                      refCamPos = Quat(camPos, vec3(refcOri.x, 0.0, 0.0), 1.0);
                      refCamPos = Quat(refCamPos, vec3(0.0, refcOri.y, 0.0), 1.0);
                      refCamPos = Quat(refCamPos, vec3(0.0, 0.0, refcOri.z), 1.0);
                    }
                    
                  `,
                  fragDeclaration:     `
                    uniform float reflection;
                    uniform float refFlatShading;
                    uniform float refTheta;
                    uniform float refOmitEquirectangular;
                    uniform float refFlipRefs;
                    uniform sampler2D reflectionMap;
                    varying vec3 refNV;
                    varying vec3 refCamPos;

                    vec3 Reflect(vec3 a, vec3 n){
                      float d1 = sqrt(a.x * a.x + a.y * a.y + a.z * a.z) + 0.00001;
                      float d2 = sqrt(n.x * n.x + n.y * n.y + n.z * n.z) + 0.00001;
                      a.x = a.x / d1;
                      a.y = a.y / d1;
                      a.z = a.z / d1;
                      n.x = n.x / d2;
                      n.y = n.y / d2;
                      n.z = n.z / d2;
                      float dot = -a.x*n.x + -a.y*n.y + -a.z*n.z;
                      float rx = -a.x - 2.0 * n.x * dot;
                      float ry = -a.y - 2.0 * n.y * dot;
                      float rz = -a.z - 2.0 * n.z * dot;
                      return vec3(-rx*d1, -ry*d1, -rz*d1);
                    }
      
                  `,
                  fragCode:            `
                    //light.rgb *= .5;
                    //light.rgb += .05;
                    float refP1, refP2;
                    float refMul = cameraMode == 1.0 ? 1.0 : -1.0;
                    if(refOmitEquirectangular != 1.0){
                      //float pitch = cameraMode == 1.0 ? -camOri.y : camOri.y;
                      vec3 reflectionPos = Reflect(vec3(
                        (fPos.x + geoPos.x * fov * refMul) - refCamPos.x * fov,
                        (fPos.y + geoPos.y * fov * refMul) - refCamPos.y * fov,
                        (fPos.z + geoPos.z * fov * refMul) - refCamPos.z * fov
                      ), refNV);
                      float px = reflectionPos.x;
                      float py = reflectionPos.y;
                      float pz = reflectionPos.z;
                      
                      
                      refP1 = 0.5+atan(px, pz) / M_PI / 2.0 + 0.5;
                      
                      if(cameraMode == 1.0){
                        refP2 = acos( py / (.001 + sqrt(px * px + py * py + pz * pz))) / M_PI;
                      }else{
                        refP1 += 0.5;
                        refP2 = -acos( py / (.001 + sqrt(px * px + py * py + pz * pz))) / M_PI;
                      }
                      
                      
                      if(refFlipRefs == 1.0) refP2 = 1.0 - refP2;
                    } else {
                      refP1 = vUv.x;
                      refP2 = vUv.y;
                    }
                    
                    vec2 refCoords = vec2(refP1 + refTheta, refP2);
                    vec4 refCol = vec4(texture2D(reflectionMap, refCoords).rgb * 1.25, reflection);
                    addInColor = merge(addInColor, refCol);
                  `,
                }
                uniformOption.omap = uniformOption.map
                dataset.optionalUniforms.push( uniformOption )
              }
            break
            case 'refraction':
              if(typeof option[key]?.enabled == 'undefined' ||
                 !!option[key].enabled){
                var uniformOption = {
                  name:                option[key].type,
                  playbackSpeed:       typeof option[key].playbackSpeed == 'undefined' ?
                                         1 : option[key].playbackSpeed,
                  involveCache:        typeof option[key].involveCache == 'undefined' ? true : option[key].involveCache,
                  enabled:             typeof option[key].enabled== 'undefined' ?  true : !!option[key].enabled,
                  canvasTexture:        typeof option[key].canvasTexture == 'undefined' ? '' : option[key].canvasTexture,
                  muted:               typeof option[key].muted == 'undefined' ?
                                         true : option[key].muted,
                  map:                 option[key].map,
                  loc:                 '',
                  value:               typeof option[key].value == 'undefined' ?
                                         .5 : option[key].value,
                  flatShading:         typeof option[key].flatShading == 'undefined' ?
                                         false : option[key].flatShading,
                  flipRefractions:     typeof option[key].flipRefractions == 'undefined' ? 0 : option[key].flipRefractions,
                  angleOfRefraction:   typeof option[key].angleOfRefraction == 'undefined' ? .25 :option[key].angleOfRefraction,
                  theta:               typeof option[key].theta == 'undefined' ?0:option[key].theta,
                  flatShadingUniform:  'refractionFlatShading',
                  dataType:            'uniform1f',
                  vertDeclaration:     `
                    varying vec3 refractionNV;
                    varying vec3 refractionCamPos;
                    uniform float refractionFlatShading;
                    uniform float angleOfRefraction;
                  `,
                  vertCode:            ` 
                  
                    vec3 refractioncOri;
                    
                    if(cameraMode == 1.0) {
                      refractioncOri = vec3(camOri.x, camOri.y, camOri.z);
                    }else{
                      refractioncOri = -vec3(camOri.x, camOri.y, -camOri.z);
                    }

                    refractionNV = refractionFlatShading == 1.0 ? fsnVec : nVec;

                    if(cameraMode == 1.0){
                      refractionNV = Quat(refractionNV, vec3(refractioncOri.x, refractioncOri.y,0.0), 1.0);
                      refractionNV = Quat(refractionNV, vec3(0.0, 0.0, refractioncOri.z), 1.0);

                      refractionCamPos = -camPos;
                    }else{
                      refractionNV = Quat(refractionNV, vec3(refractioncOri.x, refractioncOri.y,0.0), 1.0);
                      refractionNV = Quat(refractionNV, vec3(0.0, 0.0, refractioncOri.z), 1.0);

                      refractionCamPos = Quat(camPos, vec3(refractioncOri.x, refractioncOri.y,0.0), 1.0);
                      refractionCamPos = Quat(refractionCamPos, vec3(0.0, 0.0, refractioncOri.z), 1.0);
                    }

                  `,
                  fragDeclaration:     `
                    uniform float refraction;
                    uniform float refractionTheta;
                    uniform float refractionOmitEquirectangular;
                    uniform float refractionFlipRefs;
                    uniform sampler2D refractionMap;
                    uniform float angleOfRefraction;
                    varying vec3 refractionNV;
                    varying vec3 refractionCamPos;

                    vec3 Refract(vec3 a, vec3 n, float ip){
                      
                      float d1 = sqrt(a.x * a.x + a.y * a.y + a.z * a.z) + 0.00001;
                      float d2 = sqrt(n.x * n.x + 
                                      n.y * n.y +
                                      n.z * n.z) + 0.00001;

                      a.x /= d1;
                      a.y /= d1;
                      a.z /= d1;
                      n.x /= d2;
                      n.y /= d2;
                      n.z /= d2;

                      
                      float dot = -a.x*n.x + -a.y*n.y + -a.z*n.z;
                      float rx = -a.x - 2.0 * n.x * dot;
                      float ry = -a.y - 2.0 * n.y * dot;
                      float rz = -a.z - 2.0 * n.z * dot;

                      return vec3(-rx*d1 * ip + a.x*d1 * (1.0 - ip),
                                  -ry*d1 * ip + a.y*d1 * (1.0 - ip),
                                  -rz*d1 * ip + a.z*d1 * (1.0 - ip));
                    }
      
                  `,
                  fragCode:            `
                    float refractionP1, refractionP2;
                    if(refractionOmitEquirectangular != 1.0){
                      
                      vec3 testVec = vec3(
                        fPos.x - refractionCamPos.x * fov,
                        fPos.y - refractionCamPos.y * fov,
                        fPos.z - refractionCamPos.z * fov
                      );
                      
                      vec3 refractionPos = Refract(testVec, refractionNV, angleOfRefraction);
                      float px = refractionPos.x;
                      float py = refractionPos.y;
                      float pz = refractionPos.z;
                      refractionP1 = atan(px, pz) / M_PI / 2.0;
                      if(cameraMode == 1.0){
                        refractionP2 = acos( py / (.001 + sqrt(px * px + py * py + pz * pz))) / M_PI;
                      }else{
                        refractionP1 += 0.5;
                        refractionP2 = -acos( py / (.001 + sqrt(px * px + py * py + pz * pz))) / M_PI;
                      }
                      if(refractionFlipRefs == 1.0) refractionP2 = 1.0 - refractionP2;
                    } else {
                      refractionP1 = vUv.x;
                      refractionP2 = vUv.y;
                    }
                    
                    vec2 refractionCoords = vec2(refractionP1 + refractionTheta, refractionP2);
                    addInColor = merge(addInColor,
                      vec4(texture2D(refractionMap,
                        refractionCoords).rgb * 1.25, refraction));
                  `,
                }
                uniformOption.omap = uniformOption.map
                dataset.optionalUniforms.push( uniformOption )
              }
            break
            case 'refraction2':
              if(typeof option[key]?.enabled == 'undefined' ||
                 !!option[key].enabled){
                var uniformOption = {
                  name:                option[key].type,
                  enabled:             typeof option[key].enabled== 'undefined' ?  true : !!option[key].enabled,
                  playbackSpeed:       typeof option[key].playbackSpeed == 'undefined' ?  1 : option[key].playbackSpeed,
                  involveCache:        typeof option[key].involveCache == 'undefined' ? true : option[key].involveCache,
                  canvasTexture:  typeof option[key].canvasTexture == 'undefined' ? '' : option[key].canvasTexture,
                  muted:  typeof option[key].muted == 'undefined' ?  true : option[key].muted,
                  map:                 option[key].map,
                  loc:                 '',
                  value:               typeof option[key].value == 'undefined' ? .5 : option[key].value,
                  flatShading:         typeof option[key].flatShading == 'undefined' ? false : option[key].flatShading,
                  flipRefractions:     typeof option[key].flipRefraction2s == 'undefined' ? 0 : option[key].flipRefraction2s,
                  refractionExponent:     typeof option[key].refractionExponent == 'undefined' ? 3.0 : option[key].refractionExponent,
                  omitEquirectangular2:   typeof option[key].omitEquirectangular == 'undefined' ? 0 : option[key].omitEquirectangular,
                  angleOfRefraction:   typeof option[key].angleOfRefraction == 'undefined' ? .25 :option[key].angleOfRefraction,
                  theta:               typeof option[key].theta == 'undefined' ?0:option[key].theta,
                  flatShadingUniform:  'refraction2FlatShading',
                  dataType:            'uniform1f',
                  vertDeclaration:     `
                  `,
                  vertCode:            ` 
                  `,
                  fragDeclaration:     `
                    uniform float refractionExponent2;
                    uniform float refraction2;
                    uniform float refraction2Theta;
                    uniform float refraction2OmitEquirectangular;
                    uniform float refraction2FlipRefs;
                    uniform sampler2D refraction2Map;
                    uniform float angleOfRefraction2;
                  `,
                  fragCode:            `
                  /*
                    float ref2p1, ref2p2, d;
                    float ref2rx = rasterPos.x;
                    float ref2ry = rasterPos.y;

                    float ref2val, ref2x3, ref2y3, ref2z3, ref2dist;
                    float ref2p1Red =0.0, ref2p2Red = 0.0;
                    float ref2p1Green = 0.0, ref2p2Green = 0.0;
                    float ref2p1Blue = 0.0, ref2p2Blue = 0.0;
                      
                    if(refraction2OmitEquirectangular == 1.0){
                      ref2p1 = rasterPos.x/resolution.x;
                      ref2p2 = rasterPos.y/resolution.y;
                    }else{
                      float ar = resolution.x/resolution.y;
                      float ref2x1 = ref2rx*ar;
                      float ref2y1 = ref2ry;
                      float ref2z1 = 0.0;

                      // roll
                      p = atan(ref2x1, ref2y1) - camOri.x;
                      d = sqrt( ref2x1 * ref2x1 + ref2y1 * ref2y1 );
                      ref2x1 = sin(p) * d;
                      ref2y1 = cos(p) * d;

                      // pitch
                      float p;
                      if(cameraMode == 1.0){
                        p = atan(ref2y1, ref2z1) + camOri.y;
                      }else{
                        p = atan(ref2y1, ref2z1) - camOri.y;
                      }

                      float d = sqrt( ref2y1 * ref2y1 + ref2z1 * ref2z1 );
                      ref2y1 = sin(p) * d;
                      ref2z1 = cos(p) * d;

                      // yaw
                      p = atan(-ref2x1, -ref2z1) + camOri.z + .5;
                      d = sqrt( ref2x1 * ref2x1 + ref2z1 * ref2z1 );
                      ref2x1 = sin(p) * d;
                      ref2z1 = cos(p) * d;

                      float ref2v = 0.83 / (900.0/fov);
                      float ref2x2 = 0.0;
                      float ref2y2 = 0.0;
                      float ref2z2 = ref2v;
                      
                      // roll
                      p = atan(ref2x2, ref2y2) - camOri.x;
                      d = sqrt( ref2x2 * ref2x2 + ref2y2 * ref2y2 );
                      ref2x2 = sin(p) * d;
                      ref2y2 = cos(p) * d;
                      
                      // pitch
                      p = atan(ref2y2, ref2z2) - camOri.y * (cameraMode == 1.0 ? -1.0: 1.0);
                      d = sqrt( ref2y2 * ref2y2 + ref2z2 * ref2z2 );
                      ref2y2 = sin(p) * d;
                      ref2z2 = cos(p) * d;
                      
                      // yaw
                      p = atan(-ref2x2, -ref2z2) + camOri.z + .5;
                      d = sqrt( ref2x2 * ref2x2 + ref2z2 * ref2z2 );
                      ref2x2 = sin(p) * d;
                      ref2z2 = cos(p) * d;
                      
                      float lowerZ = nVec.z/2.0;
                      float upperZ = nVec.z;
                      float rangeZ = upperZ - lowerZ*(abs(angleOfRefraction2)*20.0);
                      float steps = 5.0;
                      
                      for(float k = 0.0; k < 5.0; k++){
                        
                        float nVecz = nVec.z + rangeZ / steps * k;
                        float multRed = 1.0+max(0.0, (sin(M_PI/steps*(k-1.0))-.5))*.3;
                        float multGreen = 1.0+max(0.0, (sin(M_PI/steps*(k-1.0)+1.0)-.5))*.3;
                        float multBlue = 1.0+max(0.0, (sin(M_PI/steps*(k-1.0)+M_PI/2.5+1.6)-.5));
                        
                        ref2val = 1.0 -
                           pow(.5 * (-1.66-nVecz), 7.0) * 50.0 * angleOfRefraction2;
                        ref2x3 = (ref2x1 / ref2val - ref2x2);
                        ref2y3 = (ref2y1 / ref2val - ref2y2);
                        ref2z3 = (ref2z1 / ref2val - ref2z2);
                        ref2dist = sqrt(
                          ref2x3 * ref2x3 +
                          ref2y3 * ref2y3 +
                          ref2z3 * ref2z3
                        );
                        ref2p1Red += -(atan(ref2x3, ref2z3) + refraction2Theta) / M_PI / 2.0 / steps * multRed;
                        ref2p2Red += acos(ref2y3 / ref2dist) / M_PI / steps * multRed;

                        ref2val = 1.0 -
                           pow(.5 * (-1.66-nVecz), 7.0) * 50.0 * angleOfRefraction2;
                        ref2x3 = (ref2x1 / ref2val - ref2x2);
                        ref2y3 = (ref2y1 / ref2val - ref2y2);
                        ref2z3 = (ref2z1 / ref2val - ref2z2);
                        ref2dist = sqrt(
                          ref2x3 * ref2x3 +
                          ref2y3 * ref2y3 +
                          ref2z3 * ref2z3
                        );
                        ref2p1Green += -(atan(ref2x3, ref2z3) + refraction2Theta) / M_PI / 2.0 / steps * multGreen;
                        ref2p2Green += acos(ref2y3 / ref2dist) / M_PI / steps * multGreen;

                        ref2val = 1.0 -
                           pow(.5 * (-1.66-nVecz), 7.0) * 50.0 * angleOfRefraction2;
                        ref2x3 = (ref2x1 / ref2val - ref2x2);
                        ref2y3 = (ref2y1 / ref2val - ref2y2);
                        ref2z3 = (ref2z1 / ref2val - ref2z2);
                        ref2dist = sqrt(
                          ref2x3 * ref2x3 +
                          ref2y3 * ref2y3 +
                          ref2z3 * ref2z3
                        );
                        ref2p1Blue += -(atan(ref2x3, ref2z3) + refraction2Theta) / M_PI / 2.0 / steps * multBlue;
                        ref2p2Blue += acos(ref2y3 / ref2dist) / M_PI / steps * multBlue;
                      }
                    }
                    
                    
                    vec2 ref2coordsRed   = vec2(ref2p1Red+.5/M_PI/2.0, ref2p2Red);
                    vec2 ref2coordsGreen = vec2(ref2p1Green+.5/M_PI/2.0, ref2p2Green);
                    vec2 ref2coordsBlue  = vec2(ref2p1Blue+.5/M_PI/2.0, ref2p2Blue);
                    float red   = texture2D(refraction2Map, ref2coordsRed).r;
                    float green = texture2D(refraction2Map, ref2coordsGreen).g;
                    float blue  = texture2D(refraction2Map, ref2coordsBlue).b;
                    vec3 rgb = vec3(red, green, blue);
                    addInColor = merge(addInColor, vec4(rgb * 1.25, refraction2));
                    */
                    
                    

                   float ref2p1, ref2p2, d;
                    float ref2rx = rasterPos.x;
                    float ref2ry = rasterPos.y;

                    float ref2val, ref2x3, ref2y3, ref2z3, ref2dist;
                    float ref2p1Red, ref2p2Red;
                    float ref2p1Green, ref2p2Green;
                    float ref2p1Blue, ref2p2Blue;
                      
                    if(refraction2OmitEquirectangular == 1.0){
                      ref2p1 = rasterPos.x/resolution.x;
                      ref2p2 = rasterPos.y/resolution.y;
                    }else{
                      float ar = resolution.x/resolution.y;
                      float ref2x1 = ref2rx*ar;
                      float ref2y1 = ref2ry;
                      float ref2z1 = 0.0;

                      // roll
                      p = atan(ref2x1, ref2y1) - camOri.x;
                      d = sqrt( ref2x1 * ref2x1 + ref2y1 * ref2y1 );
                      ref2x1 = sin(p) * d;
                      ref2y1 = cos(p) * d;

                      // pitch
                      float p;
                      if(cameraMode == 1.0){
                        p = atan(ref2y1, ref2z1) + camOri.y;
                      }else{
                        p = atan(ref2y1, ref2z1) - camOri.y;
                      }

                      float d = sqrt( ref2y1 * ref2y1 + ref2z1 * ref2z1 );
                      ref2y1 = sin(p) * d;
                      ref2z1 = cos(p) * d;

                      // yaw
                      p = atan(-ref2x1, -ref2z1) + camOri.z + .5;
                      d = sqrt( ref2x1 * ref2x1 + ref2z1 * ref2z1 );
                      ref2x1 = sin(p) * d;
                      ref2z1 = cos(p) * d;

                      float ref2v = 0.83 / (900.0/fov);
                      float ref2x2 = 0.0;
                      float ref2y2 = 0.0;
                      float ref2z2 = ref2v;
                      
                      // roll
                      p = atan(ref2x2, ref2y2) - camOri.x;
                      d = sqrt( ref2x2 * ref2x2 + ref2y2 * ref2y2 );
                      ref2x2 = sin(p) * d;
                      ref2y2 = cos(p) * d;
                      
                      // pitch
                      p = atan(ref2y2, ref2z2) - camOri.y * (cameraMode == 1.0 ? -1.0: 1.0);
                      d = sqrt( ref2y2 * ref2y2 + ref2z2 * ref2z2 );
                      ref2y2 = sin(p) * d;
                      ref2z2 = cos(p) * d;
                      
                      // yaw
                      p = atan(-ref2x2, -ref2z2) + camOri.z + .5;
                      d = sqrt( ref2x2 * ref2x2 + ref2z2 * ref2z2 );
                      ref2x2 = sin(p) * d;
                      ref2z2 = cos(p) * d;
                      
                      ref2val = 1.0 -
                         pow(.5 * (-1.66-nVec.z), 7.0) * 50.0 * angleOfRefraction2;
                      ref2x3 = (ref2x1 / ref2val - ref2x2);
                      ref2y3 = (ref2y1 / ref2val - ref2y2);
                      ref2z3 = (ref2z1 / ref2val - ref2z2);
                      ref2dist = sqrt(
                        ref2x3 * ref2x3 +
                        ref2y3 * ref2y3 +
                        ref2z3 * ref2z3
                      );
                      ref2p1Red = -(atan(ref2x3, ref2z3) + refraction2Theta) / M_PI / 2.0;
                      ref2p2Red = acos(ref2y3 / ref2dist) / M_PI;

                      ref2val = 1.0 -
                         pow(.5 * (-1.66-nVec.z/1.033), 7.0) * 50.0 * angleOfRefraction2;
                      ref2x3 = (ref2x1 / ref2val - ref2x2);
                      ref2y3 = (ref2y1 / ref2val - ref2y2);
                      ref2z3 = (ref2z1 / ref2val - ref2z2);
                      ref2dist = sqrt(
                        ref2x3 * ref2x3 +
                        ref2y3 * ref2y3 +
                        ref2z3 * ref2z3
                      );
                      ref2p1Green = -(atan(ref2x3, ref2z3) + refraction2Theta) / M_PI / 2.0;
                      ref2p2Green = acos(ref2y3 / ref2dist) / M_PI;

                      ref2val = 1.0 -
                         pow(.5 * (-1.66-nVec.z/1.066), 7.0) * 50.0 * angleOfRefraction2;
                      ref2x3 = (ref2x1 / ref2val - ref2x2);
                      ref2y3 = (ref2y1 / ref2val - ref2y2);
                      ref2z3 = (ref2z1 / ref2val - ref2z2);
                      ref2dist = sqrt(
                        ref2x3 * ref2x3 +
                        ref2y3 * ref2y3 +
                        ref2z3 * ref2z3
                      );
                      ref2p1Blue = -(atan(ref2x3, ref2z3) + refraction2Theta) / M_PI / 2.0;
                      ref2p2Blue = acos(ref2y3 / ref2dist) / M_PI;
                    }
                    
                    
                    vec2 ref2coordsRed   = vec2(ref2p1Red+.5/M_PI/2.0, ref2p2Red);
                    vec2 ref2coordsGreen = vec2(ref2p1Green+.5/M_PI/2.0, ref2p2Green);
                    vec2 ref2coordsBlue  = vec2(ref2p1Blue+.5/M_PI/2.0, ref2p2Blue);
                    float red   = texture2D(refraction2Map, ref2coordsRed).r;
                    float green = texture2D(refraction2Map, ref2coordsGreen).g;
                    float blue  = texture2D(refraction2Map, ref2coordsBlue).b;
                    vec3 rgb = vec3(red, green, blue);
                    addInColor = merge(addInColor, vec4(rgb * 1.25, refraction2));
                  `,
                }
                uniformOption.omap = uniformOption.map
                dataset.optionalUniforms.push( uniformOption )
              }
            break
            case 'phong':
              if(typeof option[key]?.enabled == 'undefined' ||
                 !!option[key].enabled){
                var uniformOption = {
                  name:                option[key].type,
                  loc:                 '',
                  enabled:             typeof option[key].enabled== 'undefined' ?  true : !!option[key].enabled,
                  value:               typeof option[key].value == 'undefined' ?
                                         .3 : option[key].value,
                  flatShading:         typeof option[key].flatShading == 'undefined' ?
                                         false : option[key].flatShading,
                  flatShadingUniform:  'phongFlatShading',
                  theta:                typeof option[key].theta == 'undefined' ?
                                          .5: option[key].theta,
                  dataType:            'uniform1f',
                  vertDeclaration:     `
                  `,
                  vertCode:            `
                    hasPhong = 1.0;
                  `,
                  fragDeclaration:     `
                    uniform float phong;
                    uniform float phongTheta;
                    uniform float phongFlatShading;
                    vec3 phongPos;
                  `,
                  fragCode:            `
                    if(isLight == 0.0 &&
                       isSprite == 0.0 &&
                       (shapeArrayIsSprite == 0.0 ||
                       overrideSpriteShapeArrayOrientation == 1.0) &&
                       isParticle == 0.0 &&
                       isLine == 0.0){
                      //light.rgb *= .5;
                      float phongP1, phongP2;
                      float px, py, pz;
                      if(phongFlatShading != 0.0){
                        phongPos = R_rpy(fsnVec, vec3(camOri.x, 0.0, 0.0));
                      }else{
                        phongPos = R_rpy(nVec, vec3(camOri.x, 0.0, 0.0));
                      }
                      px = phongPos.x;
                      py = phongPos.y;
                      pz = phongPos.z;

                      phongP1 = atan(px, pz) + phongTheta;
                      phongP2 = -acos( py / (.001 + sqrt(px * px + py * py + pz * pz)))-.2;
                      
                      //if(refFlipRefs == 1.0) phongP2 = M_PI - phongP2;

                      float fact = pow(pow((1.0+cos(phongP1)) * (1.0+cos(phongP2+M_PI/2.0)), 3.0), 3.0) / 5e5 * phong +
                      pow(pow((1.0+cos(phongP1 + M_PI)) * (1.0+cos(phongP2+M_PI/2.0)), 3.0), 3.0) / 5e5 * phong;
                      light = vec4(light.rgb + fact, 1.0) * 15.0;
                    }
                  `,
                }
                dataset.optionalUniforms.push( uniformOption )
              }
            break
          }
        break
      }
    })
  })
  
  let ret = {
    ConnectGeometry: null,
    datasets: [],
  }
  
  
  if(renderer.contextType != '2d') {
  
    //gl.clear(gl.COLOR_BUFFER_BIT)
    //gl.disable(gl.CULL_FACE)
    gl.cullFace(gl.BACK)
    if(renderer.alpha) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
      gl.enable(gl.BLEND)
      gl.disable(gl.DEPTH_TEST)
    }else{
      gl.enable(gl.DEPTH_TEST)
      //gl.cullFace(gl.BACK)
    }


    let uVertDeclaration = ''
    dataset.optionalUniforms.map(v=>{ uVertDeclaration += ("\n" + v.vertDeclaration + "\n") })
    let uVertCode= ''
    dataset.optionalUniforms.map(v=>{ uVertCode += ("\n" + v.vertCode + "\n") })

    let uFragDeclaration = ''
    dataset.optionalUniforms.map(v=>{ uFragDeclaration += ("\n" + v.fragDeclaration + "\n") })
    let uFragCode= ''
    dataset.optionalUniforms.map(v=>{ uFragCode += ("\n" + v.fragCode + "\n") })

    let aVertDeclaration = ''
    dataset.optionalAttributes.map(v=>{ aVertDeclaration += ("\n" + v.vertDeclaration + "\n") })
    let aVertCode= ''
    dataset.optionalAttributes.map(v=>{ aVertCode += ("\n" + v.vertCode + "\n") })
    
    let aFragDeclaration = ''
    dataset.optionalAttributes.map(v=>{ aFragDeclaration += ("\n" + v.fragDeclaration + "\n") })
    let aFragCode= ''
    dataset.optionalAttributes.map(v=>{ aFragCode += ("\n" + v.fragCode + "\n") })

    ret.vert = `
      //#ifdef GL_VERTEX_PRECISION_HIGH
        precision highp float;
      //#else
      //  precision mediump float;
      //#endif
      #define M_PI 3.14159265358979323
      
      uniform float t;
      uniform vec3 color;
      uniform float factor;
      uniform float flatShading;
      uniform float ambientLight;
      uniform float plugin;
      uniform vec3 camPos;
      uniform vec3 camOri;
      uniform vec3 geoPos;
      uniform vec3 geoOri;
      uniform float rotationMode;
      uniform float camRotationMode;
      uniform float omitSplitCheck;
      uniform float splitCheckPass;
      uniform float pointSize;
      uniform float isSprite;
      uniform float shapeArrayIsSprite;
      uniform float overrideSpriteShapeArrayOrientation;
      uniform float isLight;
      uniform float cameraMode;
      uniform float isParticle;
      uniform float isLine;
      uniform float penumbraPass;
      uniform float fov;
      uniform float equirectangular;
      uniform float maxHeightmap;
      uniform float equirectangularHeightmap;
      uniform float renderNormals;
      uniform vec2 resolution;
      uniform float useHeightMap;
      uniform float heightMapIntensity;
      uniform sampler2D heightMap;

      attribute vec2 uv;
      attribute vec3 offset;
      attribute vec3 position;
      attribute vec3 normal;
      attribute vec3 normalVec;
      attribute vec3 flatShadingNormalVec;
      varying vec3 rasterPos;
      varying float depth;
      varying vec2 vUv;
      varying vec2 uvi;
      varying vec3 nVec;
      varying vec3 fsnVec;
      varying vec3 nVeci;
      varying vec3 fPos;
      varying vec3 fPosi;
      varying float skip;
      varying float hasPhong;

      ${uVertDeclaration}
      ${aVertDeclaration}

      vec3 pFunc(vec3 pt, float cosa, float sina,
                          float cosb, float sinb,
                          float cosc, float sinc){
        float xx, xy, xz, yx, yy, yz, zx, zy, zz;
        xx = cosa*cosb;
        xy = cosa*sinb*sinc - sina*cosc;
        xz = cosa*sinb*cosc + sina*sinc;
        yx = sina*cosb;
        yy = sina*sinb*sinc + cosa*cosc;
        yz = sina*sinb*cosc - cosa*sinc;
        zx = -sinb;
        zy = cosb*sinc;
        zz = cosb*cosc;
        return vec3(xx*pt.x + xy*pt.y + xz*pt.z,
                    yx*pt.x + yy*pt.y + yz*pt.z,
                    zx*pt.x + zy*pt.y + zz*pt.z);
      }
      vec3 Quat(vec3 pos, vec3 rot, float isGeo){
        
        if(isLine != 0.0) return pos;
        float cosa, sina, cosb, sinb, cosc, sinc;
        vec3 ret = vec3(pos.x, pos.y, pos.z);
        if(isGeo == 0.0){
          if(camRotationMode == 0.0){
            cosa = cos(-rot.x); sina = sin(-rot.x);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(-rot.z); sinb = sin(-rot.z);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret,    cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(rot.y);  sinc = sin(rot.y);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
          }
          if(camRotationMode == 1.0){
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(rot.y);  sinc = sin(rot.y);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(-rot.z); sinb = sin(-rot.z);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret,    cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(-rot.x); sina = sin(-rot.x);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
          }
          if(camRotationMode == 2.0){
            cosa = cos(-rot.x); sina = sin(-rot.x);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(rot.y);  sinc = sin(rot.y);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(-rot.z); sinb = sin(-rot.z);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret,    cosa, sina, cosb, sinb, cosc, sinc);
          }
          if(camRotationMode == 3.0){
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(-rot.z); sinb = sin(-rot.z);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret,    cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(rot.y);  sinc = sin(rot.y);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(-rot.x); sina = sin(-rot.x);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
          }
        }
        if(isGeo == 1.0){
          if(rotationMode == 0.0){
            cosa = cos(-rot.x); sina = sin(-rot.x);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(-rot.z); sinb = sin(-rot.z);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret,    cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(rot.y);  sinc = sin(rot.y);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
          }
          if(rotationMode == 1.0){
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(rot.y);  sinc = sin(rot.y);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(-rot.z); sinb = sin(-rot.z);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret,    cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(-rot.x); sina = sin(-rot.x);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
          }
          if(rotationMode == 2.0){
            cosa = cos(-rot.x); sina = sin(-rot.x);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(rot.y);  sinc = sin(rot.y);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(-rot.z); sinb = sin(-rot.z);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret,    cosa, sina, cosb, sinb, cosc, sinc);
          }
          if(rotationMode == 3.0){
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(-rot.z); sinb = sin(-rot.z);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret,    cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(0.0);    sina = sin(0.0);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(rot.y);  sinc = sin(rot.y);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
            cosa = cos(-rot.x); sina = sin(-rot.x);
            cosb = cos(0.0);    sinb = sin(0.0);
            cosc = cos(0.0);    sinc = sin(0.0);
            ret = pFunc(ret, cosa, sina, cosb, sinb, cosc, sinc);
          }
        }
        return ret;
      }
      
      vec3 R(vec3 pos, vec3 rot, float isGeo){
        if(isLine != 0.0) return pos;
        
        float p, d;
        if(rotationMode == 0.0 || isGeo == 0.0) {
          pos.x = sin(p=atan(pos.x,pos.y)+rot.x)*(d=sqrt(pos.x*pos.x+pos.y*pos.y));
          pos.y = cos(p)*d;
          pos.x = sin(p=atan(pos.x,pos.z)+rot.z)*(d=sqrt(pos.x*pos.x+pos.z*pos.z));
          pos.z = cos(p)*d;
          pos.y = sin(p=atan(pos.y,pos.z)+rot.y)*(d=sqrt(pos.y*pos.y+pos.z*pos.z));
          pos.z = cos(p)*d;
        }
        if(rotationMode == 1.0 && isGeo == 1.0) {
          pos.y = sin(p=atan(pos.y,pos.z)+rot.y)*(d=sqrt(pos.y*pos.y+pos.z*pos.z));
          pos.z = cos(p)*d;
          pos.x = sin(p=atan(pos.x,pos.z)+rot.z)*(d=sqrt(pos.x*pos.x+pos.z*pos.z));
          pos.z = cos(p)*d;
          pos.x = sin(p=atan(pos.x,pos.y)+rot.x)*(d=sqrt(pos.x*pos.x+pos.y*pos.y));
          pos.y = cos(p)*d;
        }
        if(rotationMode == 2.0 && isGeo == 1.0) {
          pos.x = sin(p=atan(pos.x,pos.y)+rot.x)*(d=sqrt(pos.x*pos.x+pos.y*pos.y));
          pos.y = cos(p)*d;
          pos.y = sin(p=atan(pos.y,pos.z)+rot.y)*(d=sqrt(pos.y*pos.y+pos.z*pos.z));
          pos.z = cos(p)*d;
          pos.x = sin(p=atan(pos.x,pos.z)+rot.z)*(d=sqrt(pos.x*pos.x+pos.z*pos.z));
          pos.z = cos(p)*d;
        }
        return pos;
      }
      
      void main(){
        
        hasPhong = 0.0;
        
        float cx, cy, cz;
        
        if(renderNormals == 1.0){
          cx = normal.x;
          cy = normal.y;
          cz = normal.z;
        }else{
          cx = position.x + offset.x;
          cy = position.y + offset.y;
          cz = position.z + offset.z;
        }
        
        if(useHeightMap != 0.0 && renderNormals == 0.0){
          nVeci = normalVec;
          vec4 h;
          float lum;

          if(equirectangularHeightmap != 0.0){
            float p;
            float p2;
            vec3 cpos = vec3(cx, cy, cz);
            p = flatShading == 1.0 ? atan(nVeci.x, nVeci.z): atan(cpos.x, cpos.z);
            float p1;
            p1 = p / M_PI / 2.0;
            p2 = flatShading == 1.0 ?
                  acos(nVeci.y / (sqrt(nVeci.x*nVeci.x + nVeci.y*nVeci.y + nVeci.z*nVeci.z)+.00001)) / M_PI   :
                  acos(cpos.y / (sqrt(cpos.x*cpos.x + cpos.y*cpos.y + cpos.z*cpos.z)+.00001)) / M_PI;
            uvi = vec2(p1, p2);
          } else {
            uvi = uv;
          }

            
          h = texture2D( heightMap, uvi);
          lum = min(maxHeightmap, ((h.r + h.g + h.b) / 3.0) * (heightMapIntensity) / 2.0);
          cx += normalVec.x * lum;
          cy += normalVec.y * lum;
          cz += normalVec.z * lum;

          
        }else{
          uvi = uv / 2.0;
          uvi = vec2(uvi.x, .5 - uvi.y);
          nVeci = normalVec;
        }
        
        fPosi = vec3(cx, cy, cz);
        
        // camera rotation
        
        vec3 geo, pos;
        float cpx = camPos.x;
        float cpy = camPos.y;
        float cpz = camPos.z;
        
        fsnVec = flatShadingNormalVec;
        
        if(cameraMode == 1.0){  // 'FPS' mode
          if(isSprite != 0.0 || isLight != 0.0){
            geo = Quat(geoPos, vec3(camOri.x, -camOri.y, -camOri.z), 0.0);
            pos = vec3(cx, cy, cz);
            pos = Quat(pos,  vec3(0.0, camOri.y, 0.0), 0.0);
            pos = Quat(pos,  vec3(0.0, 0.0, camOri.z), 0.0);
            pos = Quat(pos,  vec3(camOri.x, 0.0, 0.0), 0.0);
            pos.x += cpx;
            pos.y += cpy;
            pos.z += cpz;
            pos = Quat(pos,  vec3(-camOri.x, -camOri.y, -camOri.z), 0.0);
            nVec = Quat(nVeci, vec3(geoOri.x, -geoOri.y, -geoOri.z), 1.0);
            nVec = Quat(nVec, vec3(0.0, -camOri.y, -camOri.z), 0.0);

            fsnVec = Quat(fsnVec, vec3(geoOri.x, -geoOri.y, -geoOri.z), 1.0);
            fsnVec = Quat(fsnVec, vec3(0.0, -camOri.y, -camOri.z), 0.0);

          }else{
            geo = Quat(geoPos, vec3(camOri.x, -camOri.y, -camOri.z), 0.0);
            pos = Quat(vec3(cx, cy, cz), vec3(geoOri.x, -geoOri.y, -geoOri.z), 1.0);
            pos.x += cpx;
            pos.y += cpy;
            pos.z += cpz;
            pos = Quat(pos,  vec3(-camOri.x, -camOri.y, -camOri.z), 0.0);

            nVec = Quat(nVeci, vec3(geoOri.x, -geoOri.y, -geoOri.z), 1.0);
            nVec = Quat(nVec, vec3(0.0, -camOri.y, -camOri.z), 0.0);

            fsnVec = Quat(fsnVec, vec3(geoOri.x, -geoOri.y, -geoOri.z), 1.0);
            fsnVec = Quat(fsnVec, vec3(0.0, -camOri.y, -camOri.z), 0.0);
          }
          cpx = 0.0;
          cpy = 0.0;
          cpz = 0.0;
          fPos = pos;
        }else{
          if(isSprite != 0.0 || isLight != 0.0){
            geo = Quat(geoPos, vec3(camOri.x, camOri.y, -camOri.z), 0.0);
            pos = vec3(cx, cy, cz);
            nVec = vec3(nVeci.x, nVeci.y, nVeci.z);
            nVec = Quat(nVec, vec3(geoOri.x, -geoOri.y, -geoOri.z), 1.0);
            nVec = Quat(nVec, vec3(camOri.x, camOri.y, -camOri.z), 0.0);
          }else{
            geo = Quat(geoPos, vec3(camOri.x, camOri.y, -camOri.z), 0.0);
            pos = vec3(cx, cy, cz);
            pos = Quat(pos, vec3(geoOri.x, -geoOri.y, -geoOri.z), 1.0);
            pos = Quat(pos, vec3(camOri.x, camOri.y, -camOri.z), 0.0);
            
            nVec = vec3(nVeci.x, nVeci.y, nVeci.z);
            nVec = Quat(nVec, vec3(geoOri.x, -geoOri.y, -geoOri.z), 1.0);
            nVec = Quat(nVec, vec3(camOri.x, camOri.y, -camOri.z), 0.0);

            fsnVec = Quat(fsnVec, vec3(geoOri.x, -geoOri.y, -geoOri.z), 1.0);
            fsnVec = Quat(fsnVec, vec3(camOri.x, camOri.y, -camOri.z), 0.0);
          }
          fPos = pos;
        }
        
        ${uVertCode}
        ${aVertCode}
        
        float camz = cpz / 1e3 * fov;
        
        float X, Y;
        float Z = pos.z + camz + geo.z;
        if((isLine != 0.0 || isParticle != 0.0) &&
          penumbraPass != 0.0) Z += .001;
        if(isLine != 0.0){
          X = (position.x + offset.x) / resolution.x * fov;
          Y = (position.y + offset.y) / resolution.y * fov;
          Z = position.z + offset.z;
          rasterPos = vec3(X, Y, Z);
          gl_Position = vec4(X, Y, Z/10000.0, 1.0);
          depth = pow(1.0 + sqrt(X*X + Y*Y + Z*Z), 1.0) / 100.0;
          skip = 0.0;
          vUv = uv;
        }else{
          if( plugin ==  1.0 ){   // equirectangular post-processing plugin
            X = pos.x + cpx + geo.x;
            Y = pos.y + cpy + geo.y;
            Z = pos.z + cpz + geo.z;
            rasterPos = vec3(X, Y, Z);
            float dist = sqrt(X*X + Y*Y + Z*Z);
            float p1;
            if(omitSplitCheck == 0.0){
              if(splitCheckPass == 0.0){
                vec3 rot = R(vec3(X, Y, Z), vec3(0,0,M_PI/2.0), 0.0);
                X = rot.x;
                Y = rot.y;
                Z = rot.z;
                p1 = mod(atan(X, Z) / M_PI + 2.0, 2.0) - 1.0;
                skip = p1 <= -0.75 ? 1.0 : 0.0;
                p1 += .5;
              }else{
                vec3 rot = R(vec3(X, Y, Z), vec3(0,0,-M_PI/2.0), 0.0);
                X = rot.x;
                Y = rot.y;
                Z = rot.z;
                p1 = mod(atan(X, Z) / M_PI + 2.0, 2.0) - 1.0;
                skip = p1 >= 0.75 ? 1.0 : 0.0;
                p1 -= .5;
              }
            }else{
              skip = 0.0;
              p1 = atan(X, Z) / M_PI;
            }
            if(skip == 0.0){
              float p2 = - (acos(Y / (dist + .0001)) / M_PI * 2.0 - 1.0) * 1.05;
              gl_PointSize = 100.0 * pointSize / dist;
              gl_Position = vec4(p1, p2, dist/10000.0, 1.0);
              vUv = uv;
            }
          } else {  // default projection
            X = (pos.x + cpx + geo.x) / Z / resolution.x * fov;
            Y = (pos.y + cpy + geo.y) / Z / resolution.y * fov;
            if(Z > 0.0) {
              gl_PointSize = 100.0 * pointSize / Z;
              rasterPos = vec3(X, Y, Z);
              gl_Position = vec4(X, Y, Z/10000.0, 1.0);
              float nx = pos.x + cpx + geo.x;
              float ny = pos.y + cpy + geo.y;
              float nz = pos.z + cpz + geo.z;
              depth = sqrt(nx*nx + ny*ny + nz*nz) / 200.0;
              skip = 0.0;
              vUv = uv;
            }else{
              skip = 1.0;
            }
          }
        }
      }
    `
    
    ret.frag = `
      //#ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
      //#else
      //  precision mediump float;
      //#endif
      #define M_PI 3.14159265358979323
      
      uniform float t;
      //uniform float factor;
      uniform vec2 resolution;
      uniform float plugin;
      uniform float flatShading;
      uniform float isSprite;
      uniform float shapeArrayIsSprite;
      uniform float overrideSpriteShapeArrayOrientation;
      uniform float isLight;
      uniform float isParticle;
      uniform float isLine;
      uniform float fov;
      uniform float cameraMode;
      uniform float camRotationMode;
      uniform vec4 pointLightPos[16];
      uniform vec4 pointLightCol[16];
      uniform float pointLightCount;
      uniform float ambientLight;
      uniform float renderNormals;
      uniform float equirectangular;
      uniform float equirectangularHeightmap;
      uniform float colorMix;
      //uniform float penumbraPass;
      uniform vec3 color;
      uniform float useHeightMap;
      uniform float heightMapIntensity;
      uniform float maxHeightmap;
      uniform sampler2D heightMap;
      uniform sampler2D baseTexture;
      uniform sampler2D supplementalTexture;
      uniform float supplementalTextureMix;
      uniform float alpha;
      uniform vec3 camPos;
      uniform vec3 camOri;
      uniform vec3 geoPos;
      uniform vec3 geoOri;
      vec4 mixColor;
      vec4 addInColor;
      
        // fog //
      uniform vec3 fogColor;
      uniform float fog;
        /////////
        
      varying float depth;
      varying vec3 rasterPos;
      varying vec2 vUv;
      varying vec2 uvi;
      varying vec3 nVec;
      varying vec3 fsnVec;
      varying vec3 nVeci;
      varying vec3 fPos;
      varying vec3 fPosi;
      varying float skip;
      varying float hasPhong;
      vec3 rgeoPos;
      float rheightMapIntensity;
      float rmaxHeightmap;
      float bMix;
      float cMix;
      float sMix;

      ${uFragDeclaration}
      ${aFragDeclaration}

      vec4 merge (vec4 col1, vec4 col2){
        return vec4((col1.rgb * col1.a) + (col2.rgb * col2.a), 1.0);
      }
      
      vec2 Coords(float flatShading, vec3 nV) {
        vec2 ret;
        if(equirectangular == 1.0){
          float p;
          float p2;
          vec3 cpos = fPosi;
          p = flatShading == 1.0 ? atan(fsnVec.x, fsnVec.z): atan(cpos.x, cpos.z) * 1.0;
          float p1;
          p1 = p / M_PI / 2.0;
          p2 = flatShading == 1.0 ?
                acos(fsnVec.y / (sqrt(fsnVec.x*fsnVec.x + fsnVec.y*fsnVec.y + fsnVec.z*fsnVec.z)+.00001)) / M_PI   :
                p2 = acos(cpos.y / (sqrt(cpos.x*cpos.x + cpos.y*cpos.y + cpos.z*cpos.z)+.00001)) / M_PI;
          ret = vec2(p1, p2);
        }else{
          ret = vUv;
        }
        return ret;
      }

      vec3 R_ypr(vec3 pos, vec3 rot){
        if(isLine != 0.0) return pos;
        float p, d;
        pos.x = sin(p=atan(pos.x,pos.z)+rot.z)*(d=sqrt(pos.x*pos.x+pos.z*pos.z));
        pos.z = cos(p)*d;
        pos.y = sin(p=atan(pos.y,pos.z)+rot.y)*(d=sqrt(pos.y*pos.y+pos.z*pos.z));
        pos.z = cos(p)*d;
        pos.x = sin(p=atan(pos.x,pos.y)+rot.x)*(d=sqrt(pos.x*pos.x+pos.y*pos.y));
        pos.y = cos(p)*d;
        return pos;
      }
      
      vec3 R_yrp(vec3 pos, vec3 rot){
        if(isLine != 0.0) return pos;
        float p, d;
        pos.x = sin(p=atan(pos.x,pos.z)+rot.z)*(d=sqrt(pos.x*pos.x+pos.z*pos.z));
        pos.z = cos(p)*d;
        pos.x = sin(p=atan(pos.x,pos.y)+rot.x)*(d=sqrt(pos.x*pos.x+pos.y*pos.y));
        pos.y = cos(p)*d;
        pos.y = sin(p=atan(pos.y,pos.z)+rot.y)*(d=sqrt(pos.y*pos.y+pos.z*pos.z));
        pos.z = cos(p)*d;
        return pos;
      }
      
      vec3 R_rpy(vec3 pos, vec3 rot){
        if(isLine != 0.0) return pos;
        float p, d;
        pos.x = sin(p=atan(pos.x,pos.y)+rot.x)*(d=sqrt(pos.x*pos.x+pos.y*pos.y));
        pos.y = cos(p)*d;
        pos.y = sin(p=atan(pos.y,pos.z)+rot.y)*(d=sqrt(pos.y*pos.y+pos.z*pos.z));
        pos.z = cos(p)*d;
        pos.x = sin(p=atan(pos.x,pos.z)+rot.z)*(d=sqrt(pos.x*pos.x+pos.z*pos.z));
        pos.z = cos(p)*d;
        return pos;
      }
      
      vec4 GetPointLight(){
        
        float ret = 0.0;
        vec4 rgba = vec4(0.0, 0.0, 0.0, 1.0);
        for(int i=0; i < 16; i++){
          //if(i >= pointLightCount) break;
          vec3 lpos = pointLightPos[i].xyz;
          lpos.x -= rgeoPos.x; //- camPos.x;
          lpos.y -= rgeoPos.y; //- camPos.y;
          lpos.z -= rgeoPos.z; //- camPos.z;
          lpos = R_yrp(lpos, vec3(camOri.x, camOri.y, camOri.z ));

          float mag = pointLightPos[i].w;
          ret = mag / (1.0 + pow(1.0 + sqrt((lpos.x-fPos.x) * (lpos.x-fPos.x) + (lpos.y-fPos.y) * (lpos.y-fPos.y) +
          + (lpos.z-fPos.z) * (lpos.z-fPos.z)), 2.0) / 3.0) * 20.0;
          
          rgba.r += ret * pointLightCol[i].r;
          rgba.g += ret * pointLightCol[i].g;
          rgba.b += ret * pointLightCol[i].b;
        }
        return pointLightCount > 0.0 ? vec4(rgba.rgb + ambientLight, 1.0) : vec4(ambientLight, ambientLight, ambientLight, 1.0);
      }

      void main() {
        float factor = 1.0;
        rgeoPos = geoPos / factor;
        rheightMapIntensity = heightMapIntensity / factor;
        rmaxHeightmap = maxHeightmap / factor;

        if(isParticle != 0.0 || isLine != 0.0){

          mixColor = vec4(color.rgb, 1.0);

          ${aFragCode}

          gl_FragColor = merge(gl_FragColor, 
                           vec4(mixColor.rgb, mixColor.a * alpha));
        }else{

          addInColor = vec4(0.0, 0.0, 0.0, 0.0);
          
          vec4 light = hasPhong == 1.0 ? GetPointLight() :
                vec4(ambientLight, ambientLight, ambientLight, 1.0);
          float colorMag = 1.0;
          if(skip != 1.0){
            if(renderNormals == 1.0){
              gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0);
            }else{
              float p;
              vec3 nV, nVi;
              if(useHeightMap != 0.0){
                
                float rad = .02;
                float rad2 = -.25;
                vec2 cr1, cr2, cr3;
                float lum1, lum2, lum3;
                for(float j=0.0; j<3.0; j+=1.0){
                  
                  float tx, ty;
                  p = M_PI * 2.0 / 3.0 * j;
                  tx = -sin(p) * rad;
                  ty = -cos(p) * rad;
                
                  vec2 hcoords;
                  if(equirectangularHeightmap == 1.0){
                    float p;
                    float p2;
                    vec3 cpos = fPosi;
                    p = flatShading == 1.0 ? atan(fsnVec.x, fsnVec.z): atan(cpos.x, cpos.z) * 1.0;
                    float p1;
                    p1 = p / M_PI / 2.0;
                    p2 = flatShading == 1.0 ?
                          acos(fsnVec.y / (sqrt(fsnVec.x*nV.x + fsnVec.y*nV.y + fsnVec.z*nV.z)+.00001)) / M_PI   :
                          p2 = acos(cpos.y / (sqrt(cpos.x*cpos.x + cpos.y*cpos.y + cpos.z*cpos.z)+.00001)) / M_PI;
                    tx += p1;
                    ty += p2;
                    hcoords = vec2(tx, ty);
                  }else{
                    hcoords = vUv + vec2(tx, ty);
                  }
                  
                  vec4 htexel = texture2D( heightMap, hcoords);
                  float lum = (htexel.r + htexel.g + htexel.b) / 3.0;
                  if(j == 0.0) {
                    lum1 = lum;
                    cr1 = hcoords;
                  }
                  if(j == 1.0) {
                    lum2 = lum;
                    cr1 = hcoords;
                  }
                  if(j == 2.0) {
                    lum3 = lum;
                    cr2 = hcoords;
                  }
                }

                float a1 = cr1.x;
                float a2 = cr1.y;
                float a3 = (lum1 - 0.5) * rad2;
                
                float b1 = cr2.x - a1;
                float b2 = cr2.y - a2;
                float b3 = (lum2 - 0.5) * rad2 - a3;
                float c1 = cr3.x - cr2.x;
                float c2 = cr3.y - cr2.y;
                float c3 = (lum3 - 0.5) * rad2 - (lum2 - 0.5) * rad2;
                vec3 anorm =  vec3(b2*c3-b3*c2, b3*c1-b1*c3, b1*c2-b2*c1) * min(maxHeightmap / 5.0, (1.0 + heightMapIntensity) / 2.0);
                nV = normalize( nVec + anorm);
                nVi = normalize( nVeci + anorm);
              }else{
                nV = nVec;
                nVi = nVeci;
              }

              vec2 coords = Coords(0.0, nVi);
              vec2 sCoords = vec2(coords.x, coords.y);
              cMix = colorMix;
              sMix = supplementalTextureMix;
              bMix = 1.0;
              
              ${uFragCode}
              ${aFragCode}
              
              vec4 texel = texture2D( baseTexture, coords);
              texel = vec4(texel.rgb, bMix * texel.a);
              texel = merge(texel, vec4(texture2D( supplementalTexture, sCoords).rgb, sMix));

              float fv;
              if(isSprite != 0.0 ||
                 (shapeArrayIsSprite != 0.0 &&
                 overrideSpriteShapeArrayOrientation == 0.0) ||
                 isLight != 0.0){
                if(fog != 0.0){
                  vec4 preFog = vec4(texel.rgb * 3.0, texel.a);
                  fv = min(1.0, depth * fog) * min(alpha * 2.0, 1.0);
                  gl_FragColor = merge(vec4(preFog.rgb, (1.0 - fv)), vec4(fogColor.rgb, 0.0));
                }else{
                  gl_FragColor = vec4(texel.rgb * 2.0, texel.a * alpha);
                }
              }else{
                
                texel.a /= 2.0;
                vec4 col = merge(addInColor, texel);
                float ip = max(0.0, 1.0 - cMix);
                col = merge(vec4(col.rgb, ip),
                        vec4(color.rgb, cMix));

                col.a = 1.0;
                col.rgb *= light.rgb;
                
                
                if(fog != 0.0){
                  vec4 preFog = vec4(col.rgb * colorMag, 1.0);
                  fv = min(1.0, depth * fog);
                  gl_FragColor = merge(vec4(preFog.rgb, 1.0 - fv), vec4(fogColor.rgb, fv));
                }else{
                  gl_FragColor = vec4(col.rgb * colorMag, 1.0);
                }
              }
            }
          }
        }
      }
    `
    
    const vertexShader = gl.createShader(gl.VERTEX_SHADER)
    gl.shaderSource(vertexShader, ret.vert)
    gl.compileShader(vertexShader)

    const fragmentShader = gl.createShader(gl.FRAGMENT_SHADER)
    gl.shaderSource(fragmentShader, ret.frag)
    gl.compileShader(fragmentShader)

    ret.ConnectGeometry = (geometry, fromNullShader = false) => {

      if(0&&(geometry.shapeType == 'point light' || geometry.shapeType == 'sprite') &&
         typeof geometry?.shader != 'undefined') return
         
      var involveCache = geometry.involveCache
      
      var tempCanvases = []
      dataset.optionalUniforms.map((ou, oIdx) => {
        if(ou.canvasTexture){
          tempCanvases.push({
            oid: oIdx,
            ref: ou.canvasTexture
          })
          delete ou.canvasTexture
        }
      })

      var dset = structuredClone(dataset)

      tempCanvases.forEach(tc => {
        dset.optionalUniforms[tc.oid].canvasTexture = tc.ref
      })

      ret.datasets.push(dset)
      
      dset.program = gl.createProgram()
      
      gl.attachShader(dset.program, vertexShader)
      gl.attachShader(dset.program, fragmentShader)
      gl.linkProgram(dset.program)

      geometry.shader = ret
      var textureURL = geometry.map
      var heightMapURL = geometry.heightMap
      geometry.datasetIdx = ret.datasets.length - 1

      //gl.detachShader(dset.program, vertexShader)
      //gl.detachShader(dset.program, fragmentShader)
      //gl.deleteShader(vertexShader)
      //gl.deleteShader(fragmentShader)
      
                                
      if (gl.getProgramParameter(dset.program, gl.LINK_STATUS)) {
          
        gl.useProgram(dset.program)
        
        gl.bindBuffer(gl.ARRAY_BUFFER, geometry.vertex_buffer)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, geometry.Vertex_Index_Buffer)
        dset.locPosition = gl.getAttribLocation(dset.program, "position")
        gl.vertexAttribPointer(dset.locPosition, 3, gl.FLOAT, false, 0, 0)
        gl.enableVertexAttribArray(dset.locPosition)

        gl.bindBuffer(gl.ARRAY_BUFFER, geometry.offset_buffer)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, geometry.Offset_Index_Buffer)
        dset.locOffset = gl.getAttribLocation(dset.program, "offset")
        gl.vertexAttribPointer(dset.locOffset, 3, gl.FLOAT, false, 0, 0)
        gl.enableVertexAttribArray(dset.locOffset)

        gl.bindBuffer(gl.ARRAY_BUFFER, geometry.uv_buffer)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, geometry.UV_Index_Buffer)
        dset.locUv= gl.getAttribLocation(dset.program, "uv")
        gl.vertexAttribPointer(dset.locUv , 2, gl.FLOAT, false, 0, 0)
        gl.enableVertexAttribArray(dset.locUv)

        gl.bindBuffer(gl.ARRAY_BUFFER, geometry.normal_buffer)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, geometry.Normal_Index_Buffer)
        dset.locNormal = gl.getAttribLocation(dset.program, "normal")
        gl.vertexAttribPointer(dset.locNormal, 3, gl.FLOAT, true, 0, 0)
        gl.enableVertexAttribArray(dset.locNormal)
        
        gl.bindBuffer(gl.ARRAY_BUFFER, geometry.normalVec_buffer)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, geometry.NormalVec_Index_Buffer)
        dset.locNormalVec = gl.getAttribLocation(dset.program, "normalVec")
        gl.vertexAttribPointer(dset.locNormalVec, 3, gl.FLOAT, true, 0, 0)
        gl.enableVertexAttribArray(dset.locNormalVec)

        gl.bindBuffer(gl.ARRAY_BUFFER, geometry.flatShadingNormalVec_buffer)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, geometry.FlatShadingNormalVec_Index_Buffer)
        dset.locFlatShadingNormalVec = gl.getAttribLocation(dset.program, "flatShadingNormalVec")
        gl.vertexAttribPointer(dset.locFlatShadingNormalVec, 3, gl.FLOAT, true, 0, 0)
        gl.enableVertexAttribArray(dset.locFlatShadingNormalVec)
        
        if(!fromNullShader){
          if(!geometry.isLight){
            dset.optionalAttributes.map(async (attribute) => {
              switch(attribute.name){
                case 'custom':
                  if(geometry.isLine || geometry.shapeType == 'lines'){
                    var a = []
                    for(var i = 0; i < attribute.value.length; i+=attribute.stride)
                      for(var j = 0; j < 6; j++)
                        for(var m=0; m<attribute.stride; m++)
                          a.push(attribute.value[i+m])
                    attribute.value = a
                  }
                
                  /*
                  if(attribute.dataType == 'attribute4f'){
                    gl[attribute.dataType](attribute.loc, ...attribute.value)
                  }else{
                    gl[attribute.dataType](attribute.loc, attribute.value)
                  }
                  */
                break
              }
            })
            dset.optionalUniforms.map(async (uniform) => {
              switch(uniform.name){
               case 'fog':
               break
                case 'reflection':
                  var url = uniform.map
                  if(url){
                    let l
                    let suffix = typeof url != 'object' ? (l=url.split('.'))[l.length-1].toLowerCase() : ''
                    uniform.refTexture = gl.createTexture()
                    uniform.locRefTheta = gl.getUniformLocation(dset.program, "refTheta")
                    switch(suffix){
                      case 'mp4': case 'webm': case 'avi': case 'mkv': case 'ogv':
                        uniform.textureMode = 'video'
                        if(involveCache && (cacheItem=cache.textures.filter(v=>v.url==url)).length){
                          console.log('found video in cache... using it')
                          uniform.video = cacheItem[0].resource
                          //uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                          ret.datasets.push({texture: cacheItem[0].texture, iURL: url })
                          //gl.activeTexture(gl.TEXTURE1)
                          //BindImage(gl, uniform.video, uniform.refTexture, uniform.textureMode, -1, {url})
                        }else{
                          uniform.video = document.createElement('video')
                          uniform.video.muted = true
                          uniform.video.playbackRate = uniform.playbackSpeed
                          uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                          ret.datasets.push({
                            texture: uniform.refTexture, iURL: url })
                          uniform.video.loop = true
                          if(!uniform.muted && !audioConsent) {
                            audioConsent = true
                            GenericPopup('play audio OK?', true, ()=>{
                              cache.textures.filter(v=>v.url == url)[0].resource.muted = false
                              cache.textures.filter(v=>v.url == url)[0].resource.currentTime = 0
                              //cache.textures.filter(v=>v.url == url)[0].resource.playbackRate = cache.textures.filter(v=>v.url == url)[0].resource.defaultPlaybackRate = uniform.playbackSpeed
                              cache.textures.filter(v=>v.url == url)[0].resource.play()
                            })
                          }
                          uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                          uniform.video.oncanplay = async () => {
                            uniform.video.play()
                          }
                          gl.activeTexture(gl.TEXTURE1)
                          BindImage(gl, uniform.video, uniform.refTexture, uniform.textureMode, -1, {url})
                          cache.textures.push({
                            url,
                            resource: uniform.video,
                            texture: uniform.refTexture
                          })
                          await fetch(url).then(res=>res.blob()).then(data => {
                            uniform.video.src = URL.createObjectURL(data)
                          })
                        }
                      break
                      default:
                        uniform.textureMode = 'image'
                        if(0&&involveCache && (cacheItem=cache.textures.filter(v=>v.url==url)).length){
                          console.log('found image in cache... using it')
                          var image = cacheItem[0].resource
                          ret.datasets.push({texture: cacheItem[0].texture, iURL: url })
                          gl.activeTexture(gl.TEXTURE1)
                          BindImage(gl, image, uniform.refTexture, uniform.textureMode, -1, {url})
                        }else{
                          var image = new Image()
                          ret.datasets.push({
                            texture: uniform.refTexture, iURL: url })
                          gl.uniform1f(uniform.locRefFlipRefs , uniform.flipReflections)
                          gl.bindTexture(gl.TEXTURE_2D, uniform.refTexture)
                          image.onload = () =>{
                            gl.activeTexture(gl.TEXTURE1)
                            BindImage(gl, image, uniform.refTexture, uniform.textureMode, -1, {url})
                          }
                          uniform.image = image
                          cache.textures.push({
                            url,
                            resource: image,
                            texture: uniform.refTexture
                          })
                          await fetch(url).then(res=>res.blob()).then(data => {
                            image.src = URL.createObjectURL(data)
                          })
                        }                        
                      break
                    }
                  }
                  gl.useProgram(dset.program)
                  gl.activeTexture(gl.TEXTURE1)
                  uniform.locRefOmitEquirectangular = gl.getUniformLocation(dset.program, "refOmitEquirectangular")
                  gl.uniform1f(uniform.locRefOmitEquirectangular,
                     ( geometry.shapeType == 'rectangle' ||
                       geometry.shapeType == 'point light' ||
                       geometry.shapeType == 'sprite' ||
                       geometry.shapeType == 'particles' ||
                       geometry.shapeType == 'lines') ? 1.0 : 0.0)
                    //gl.uniform1f(uniform.locRefFlipRefs , uniform.refTexture)
                    //gl.bindTexture(gl.TEXTURE_2D, uniform.refTexture)
                  uniform.locRefFlipRefs = gl.getUniformLocation(dset.program, "refFlipRefs")
                  gl.uniform1f(uniform.locRefFlipRefs , uniform.flipReflections)
                  uniform.locRefTexture = gl.getUniformLocation(dset.program, "reflectionMap")
                  gl.bindTexture(gl.TEXTURE_2D, uniform.refTexture)
                  gl.uniform1i(uniform.locRefTexture, 1)
                  gl.activeTexture(gl.TEXTURE1)
                  gl.bindTexture(gl.TEXTURE_2D, uniform.refTexture)
                break
                case 'refraction':
                  var url = uniform.map
                  uniform.locAngleOfRefraction = gl.getUniformLocation(dset.program, 'angleOfRefraction')
                  if(url){
                    let l
                    let suffix = (l=url.split('.'))[l.length-1].toLowerCase()
                    uniform.refractionTexture = gl.createTexture()
                    uniform.locRefractionTheta = gl.getUniformLocation(dset.program, "refractionTheta")
                    switch(suffix){
                      case 'mp4': case 'webm': case 'avi': case 'mkv': case 'ogv':
                        uniform.textureMode = 'video'
                        if(involveCache && (cacheItem=cache.textures.filter(v=>v.url==url)).length){
                          console.log('found video in cache... using it')
                          uniform.video = cacheItem[0].resource
                          //uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                          ret.datasets.push({texture: cacheItem[0].texture, iURL: url })
                          //gl.activeTexture(gl.TEXTURE5)
                          //BindImage(gl, uniform.video, uniform.refractionTexture, uniform.textureMode, -1, {url})
                        }else{
                          uniform.video = document.createElement('video')
                          uniform.video.muted = true
                          uniform.video.playbackRate = uniform.playbackSpeed
                          uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                          ret.datasets.push({
                            texture: uniform.refractionTexture, iURL: url })
                          uniform.video.loop = true
                          if(!uniform.muted && !audioConsent) {
                            audioConsent = true
                            GenericPopup('play audio OK?', true, ()=>{
                              cache.textures.filter(v=>v.url == url)[0].resource.muted = false
                              cache.textures.filter(v=>v.url == url)[0].resource.currentTime = 0
                              //cache.textures.filter(v=>v.url == url)[0].resource.playbackRate = cache.textures.filter(v=>v.url == url)[0].resource.defaultPlaybackRate = uniform.playbackSpeed
                              cache.textures.filter(v=>v.url == url)[0].resource.play()
                            })
                          }
                          uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                          uniform.video.oncanplay = async () => {
                            uniform.video.play()
                          }
                          gl.activeTexture(gl.TEXTURE5)
                          BindImage(gl, uniform.video, uniform.refractionTexture, uniform.textureMode, -1, {url})
                          cache.textures.push({
                            url,
                            resource: uniform.video,
                            texture: uniform.refractionTexture
                          })
                          await fetch(url).then(res=>res.blob()).then(data => {
                            uniform.video.src = URL.createObjectURL(data)
                          })
                        }
                      break
                      default:
                        uniform.textureMode = 'image'
                        if(0&&involveCache && (cacheItem=cache.textures.filter(v=>v.url==url)).length){
                          console.log('found image in cache... using it')
                          var image = cacheItem[0].resource
                          ret.datasets.push({texture: cacheItem[0].texture, iURL: url })
                          gl.activeTexture(gl.TEXTURE5)
                          BindImage(gl, image, uniform.refractionTexture, uniform.textureMode, -1, {url})
                        }else{
                          var image = new Image()
                          ret.datasets.push({
                            texture: uniform.refractionTexture, iURL: url })
                          gl.uniform1f(uniform.locRefractionFlipRefs , uniform.flipRefractions)
                          gl.bindTexture(gl.TEXTURE_2D, uniform.refractionTexture)
                          image.onload = () =>{
                            gl.activeTexture(gl.TEXTURE5)
                            BindImage(gl, image, uniform.refractionTexture, uniform.textureMode, -1, {url})
                          }
                          uniform.image = image
                          cache.textures.push({
                            url,
                            resource: image,
                            texture: uniform.refractionTexture
                          })
                          await fetch(url).then(res=>res.blob()).then(data => {
                            image.src = URL.createObjectURL(data)
                          })
                        }                        
                      break
                    }
                  }
                  gl.useProgram(dset.program)
                  gl.activeTexture(gl.TEXTURE5)
                  uniform.locRefractionOmitEquirectangular = gl.getUniformLocation(dset.program, "refractionOmitEquirectangular")
                  gl.uniform1f(uniform.locRefractionOmitEquirectangular,
                     ( geometry.shapeType == 'rectangle' ||
                       geometry.shapeType == 'point light' ||
                       geometry.shapeType == 'sprite' ||
                       geometry.shapeType == 'particles' ||
                       geometry.shapeType == 'lines') ? 1.0 : 0.0)
                    //gl.uniform1f(uniform.locRefractionFlipRefs , uniform.refractionTexture)
                    //gl.bindTexture(gl.TEXTURE_2D, uniform.refractionTexture)
                  uniform.locRefractionFlipRefs = gl.getUniformLocation(dset.program, "refractionFlipRefs")
                  gl.uniform1f(uniform.locRefractionFlipRefs , uniform.flipRefractions)
                  uniform.locRefractionTexture = gl.getUniformLocation(dset.program, "refractionMap")
                  gl.bindTexture(gl.TEXTURE_2D, uniform.refractionTexture)
                  gl.uniform1i(uniform.locRefractionTexture, 5)
                  gl.activeTexture(gl.TEXTURE5)
                  gl.bindTexture(gl.TEXTURE_2D, uniform.refractionTexture)
                break
                case 'refraction2':
                  var url = uniform.map
                  uniform.locAngleOfRefraction2 = gl.getUniformLocation(dset.program, 'angleOfRefraction2')
                  uniform.locRefractionExponent = gl.getUniformLocation(dset.program, 'refractionExponent2')
                  uniform.locRefraction2Theta = gl.getUniformLocation(dset.program, "refraction2Theta")
                  if(url){
                    let l
                    let suffix = (l=url.split('.'))[l.length-1].toLowerCase()
                    uniform.refraction2Texture = gl.createTexture()
                    switch(suffix){
                      case 'mp4': case 'webm': case 'avi': case 'mkv': case 'ogv':
                        uniform.textureMode = 'video'
                        if(involveCache && (cacheItem=cache.textures.filter(v=>v.url==url)).length){
                          console.log('found video in cache... using it')
                          uniform.video = cacheItem[0].resource
                          //uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                          ret.datasets.push({texture: cacheItem[0].texture, iURL: url })
                          //gl.activeTexture(gl.TEXTURE6)
                          //BindImage(gl, uniform.video, uniform.refraction2Texture, uniform.textureMode, -1, {url})
                        }else{
                          uniform.video = document.createElement('video')
                          uniform.video.muted = true
                          uniform.video.playbackRate = uniform.playbackSpeed
                          uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                          ret.datasets.push({
                            texture: uniform.refraction2Texture, iURL: url })
                          uniform.video.loop = true
                          if(!uniform.muted && !audioConsent) {
                            audioConsent = true
                            GenericPopup('play audio OK?', true, ()=>{
                              cache.textures.filter(v=>v.url == url)[0].resource.muted = false
                              cache.textures.filter(v=>v.url == url)[0].resource.currentTime = 0
                              //cache.textures.filter(v=>v.url == url)[0].resource.playbackRate = cache.textures.filter(v=>v.url == url)[0].resource.defaultPlaybackRate = uniform.playbackSpeed
                              cache.textures.filter(v=>v.url == url)[0].resource.play()
                            })
                          }
                          uniform.video.playbackRate = uniform.video.defaultPlaybackRate = uniform.playbackSpeed
                          uniform.video.oncanplay = async () => {
                            uniform.video.play()
                          }
                          gl.activeTexture(gl.TEXTURE6)
                          BindImage(gl, uniform.video, uniform.refraction2Texture, uniform.textureMode, -1, {url})
                          cache.textures.push({
                            url,
                            resource: uniform.video,
                            texture: uniform.refraction2Texture
                          })
                          await fetch(url).then(res=>res.blob()).then(data => {
                            uniform.video.src = URL.createObjectURL(data)
                          })
                        }
                      break
                      default:
                        uniform.textureMode = 'image'
                        if(0&&involveCache && (cacheItem=cache.textures.filter(v=>v.url==url)).length){
                          console.log('found image in cache... using it')
                          var image = cacheItem[0].resource
                          ret.datasets.push({texture: cacheItem[0].texture, iURL: url })
                          gl.activeTexture(gl.TEXTURE6)
                          BindImage(gl, image, uniform.refraction2Texture, uniform.textureMode, -1, {url})
                        }else{
                          var image = new Image()
                          ret.datasets.push({
                            texture: uniform.refraction2Texture, iURL: url })
                          gl.uniform1f(uniform.locRefraction2FlipRefs , uniform.flipRefraction2s)
                          gl.bindTexture(gl.TEXTURE_2D, uniform.refraction2Texture)
                          image.onload = () =>{
                            gl.activeTexture(gl.TEXTURE6)
                            BindImage(gl, image, uniform.refraction2Texture, uniform.textureMode, -1, {url})
                          }
                          uniform.image = image
                          cache.textures.push({
                            url,
                            resource: image,
                            texture: uniform.refraction2Texture
                          })
                          await fetch(url).then(res=>res.blob()).then(data => {
                            image.src = URL.createObjectURL(data)
                          })
                        }                        
                      break
                    }
                  }
                  gl.useProgram(dset.program)
                  gl.activeTexture(gl.TEXTURE6)
                  uniform.locRefraction2OmitEquirectangular = gl.getUniformLocation(dset.program, "refraction2OmitEquirectangular")
                  gl.uniform1f(uniform.locRefraction2OmitEquirectangular,
                     ( geometry.shapeType == 'rectangle' ||
                       geometry.shapeType == 'point light' ||
                       geometry.shapeType == 'sprite' ||
                       geometry.shapeType == 'particles' ||
                       geometry.shapeType == 'lines') ? 1.0 : 0.0)
                    //gl.uniform1f(uniform.locRefraction2FlipRefs , uniform.refraction2Texture)
                    //gl.bindTexture(gl.TEXTURE_2D, uniform.refraction2Texture)
                  uniform.locRefraction2FlipRefs = gl.getUniformLocation(dset.program, "refraction2FlipRefs")
                  gl.uniform1f(uniform.locRefraction2FlipRefs , uniform.flipRefraction2s)
                  uniform.locRefraction2Texture = gl.getUniformLocation(dset.program, "refraction2Map")
                  gl.bindTexture(gl.TEXTURE_2D, uniform.refraction2Texture)
                  gl.uniform1i(uniform.locRefraction2Texture, 6)
                  gl.activeTexture(gl.TEXTURE6)
                  gl.bindTexture(gl.TEXTURE_2D, uniform.refraction2Texture)
                break
                case 'phong':
                  uniform.locPhongTheta = gl.getUniformLocation(dset.program, uniform.theta)
                  gl.uniform1f(uniform.locPhongTheta, uniform.theta)
                break
              }
              uniform.locFlatShading = gl.getUniformLocation(dset.program, uniform.flatShadingUniform)
              gl.uniform1f(uniform.locFlatShading , uniform.flatShading ? 1.0 : 0.0)
              
              uniform.loc = gl.getUniformLocation(dset.program, uniform.name)
              if(uniform.dataType == 'uniform4f'){
                gl[uniform.dataType](uniform.loc, ...uniform.value)
              }else{
                gl[uniform.dataType](uniform.loc, uniform.value)
              }
            })
          }
          dset.locColor = gl.getUniformLocation(dset.program, "color")
          gl.uniform3f(dset.locColor, ...HexToRGB(geometry.color))
          
          if(geometry.shapeType == 'particles' || geometry.isParticle ||
             geometry.shapeType == 'lines' || geometry.isLine){
            dset.locPointSize = gl.getUniformLocation(dset.program, "pointSize")
            gl.uniform1f(dset.locPointSize, geometry.size)
          }

          dset.locColorMix = gl.getUniformLocation(dset.program, "colorMix")
          gl.uniform1f(dset.locColorMix, geometry.colorMix)

          dset.locIsSprite = gl.getUniformLocation(dset.program, "isSprite")
          gl.uniform1f(dset.locIsSprite, geometry.isSprite ? 1.0 : 0.0)

          dset.locShapeArrayIsSprite = gl.getUniformLocation(dset.program, "shapeArrayIsSprite")
          gl.uniform1f(dset.locShapeArrayIsSprite, geometry.shapeArrayIsSprite ? 1.0 : 0.0)

          dset.locOverrideSpriteShapeArrayOrientation = gl.getUniformLocation(dset.program, "overrideSpriteShapeArrayOrientation")
          gl.uniform1f(dset.locOverrideSpriteShapeArrayOrientation, geometry.overrideSpriteShapeArrayOrientation? 1.0 : 0.0)

          dset.locCameraMode = gl.getUniformLocation(dset.program, "cameraMode")
          gl.uniform1f(dset.locCameraMode, renderer.cameraMode.toLowerCase() == 'fps' ? 1.0 : 0.0)

          
          dset.locSupplementalTextureMix = gl.getUniformLocation(dset.program, "supplementalTextureMix")
          gl.uniform1f(dset.locSupplementalTextureMix, geometry.canvasTextureMix)

          dset.locFog = gl.getUniformLocation(dset.program, "fog")
          dset.locFogColor = gl.getUniformLocation(dset.program, "fogColor")

          dset.locIsLight = gl.getUniformLocation(dset.program, "isLight")
          gl.uniform1f(dset.locIsLight, geometry.isLight ? 1.0 : 0.0)

          dset.locIsParticle = gl.getUniformLocation(dset.program, "isParticle")
          gl.uniform1f(dset.locIsParticle, geometry.isParticle ? 1.0 : 0.0)

          dset.locIsLine = gl.getUniformLocation(dset.program, "isLine")
          gl.uniform1f(dset.locIsLine, geometry.isLine ? 1.0 : 0.0)

          dset.locPenumbraPass = gl.getUniformLocation(dset.program, "penumbraPass")
          //gl.uniform1f(dset.locPenumbraPass, geometry.penumbra)

          dset.locAlpha = gl.getUniformLocation(dset.program, "alpha")
          gl.uniform1f(dset.locAlpha, geometry.alpha)

          dset.locPointLights = gl.getUniformLocation(dset.program, "pointLightPos[0]")

          dset.locPointLightCols = gl.getUniformLocation(dset.program, "pointLightCol[0]")

          dset.locPointLightCount = gl.getUniformLocation(dset.program, "pointLightCount")
          gl.uniform1f(dset.locPointLightCount, 0)

          dset.locResolution = gl.getUniformLocation(dset.program, "resolution")
          gl.uniform2f(dset.locResolution, renderer.width, renderer.height)

          dset.locEquirectangular = gl.getUniformLocation(dset.program, "equirectangular")
          gl.uniform1f(dset.locEquirectangular, geometry.equirectangular ? 1.0 : 0.0)

          dset.locT = gl.getUniformLocation(dset.program, "t")
          gl.uniform1f(dset.locT, 0)

          dset.locAmbientLight = gl.getUniformLocation(dset.program, "ambientLight")
          gl.uniform1f(dset.locAmbientLight, renderer.ambientLight)

          dset.locRotationMode= gl.getUniformLocation(dset.program, "rotationMode")
          gl.uniform1f(dset.locRotationMode, geometry.rotationMode)

          dset.texture = gl.createTexture()
          gl.activeTexture(gl.TEXTURE0)
          gl.bindTexture(gl.TEXTURE_2D, dset.texture)
          dset.locTexture = gl.getUniformLocation(dset.program, "baseTexture")
          
          //if(renderer.optionalPlugins.length){
          //  renderer.locPlugin = gl.getUniformLocation(dset.program, "plugin")
          //  renderer.locOmitSplitCheck = gl.getUniformLocation(dset.program, "omitSplitCheck")
          //  renderer.locSplitCheckPass = gl.getUniformLocation(dset.program, "splitCheckPass")
          //}

          if(geometry.heightMap){
            dset.heightTexture = gl.createTexture()
            //gl.activeTexture(gl.TEXTURE4)
            //gl.bindTexture(gl.TEXTURE_2D, dset.heightTexture)
            dset.locHeightMap = gl.getUniformLocation(dset.program, "heightMap")
            dset.locEquirectangularHeightmap = gl.getUniformLocation(dset.program, "equirectangularHeightmap")
            dset.locUseHeightMap = gl.getUniformLocation(dset.program, "useHeightMap")
            dset.locHeightMapIntensity = gl.getUniformLocation(dset.program, "heightMapIntensity")
            dset.locMaxHeightmap = gl.getUniformLocation(dset.program, "maxHeightmap")
            gl.activeTexture(gl.TEXTURE0)
          }
          
          dset.supplementalTexture = gl.createTexture()
          gl.bindTexture(gl.TEXTURE_2D, dset.supplementalTexture)
          dset.locSupplementalTexture= gl.getUniformLocation(dset.program, "supplementalTexture")
          
          if(textureURL){
            if(IsArray(textureURL)){
              geometry.textureMode = 'dataArray'
              geometry.mapIsDataArray = true
              BindImage(gl, '',  dset.texture, geometry.textureMode, 0, geometry)
            }else{
              dset.iURL = textureURL
              let l
              let suffix = typeof textureURL != 'object' ? (l=textureURL.split('.'))[l.length-1].toLowerCase() : ''
              switch(suffix){
                case 'mp4': case 'webm': case 'avi': case 'mkv': case 'ogv':
                  geometry.textureMode = 'video'
                  if(involveCache && (cacheItem=cache.textures.filter(v=>v.url == dset.iURL)).length){
                    console.log('found video in cache... using it')
                    dset.resource = cacheItem[0].resource
                    //dset.resource.playbackRate = dset.resource.defaultPlaybackRate = geometry.playbackSpeed
                    dset.texture = cacheItem[0].texture
                    //gl.activeTexture(gl.TEXTURE0)
                    //BindImage(gl, dset.resource, dset.texture, geometry.textureMode, -1, {map: textureURL})
                  }else{
                    dset.resource = document.createElement('video')
                    dset.resource.muted = true
                    dset.resource.addEventListener('canplay', () =>{
                      dset.resource.playbackRate = dset.resource.defaultPlaybackRate = geometry.playbackSpeed
                    })
                    dset.resource.loop = true
                    if(!geometry.muted && !audioConsent) {
                      audioConsent = true
                      GenericPopup('play audio OK?', true, ()=>{
                        dset.resource.muted = false
                        dset.resource.currentTime = 0
                        //dset.resource.playbackRate = dset.resource.defaultPlaybackRate = dset.resource.playbackSpeed
                        dset.resource.play()
                      })
                    }
                    dset.resource.playbackRate = dset.resource.defaultPlaybackRate = geometry.playbackSpeed
                    dset.resource.oncanplay = async () => {
                      dset.resource.play()
                    }
                    //gl.activeTexture(gl.TEXTURE0)
                    //BindImage(gl, dset.resource, dset.texture, geometry.textureMode, -1, {map: textureURL})
                    cache.textures.push({
                      url: textureURL,
                      resource: dset.resource,
                      texture: dset.texture
                    })
                    fetch(textureURL).then(res=>res.blob()).then(data => {
                      dset.resource.src = URL.createObjectURL(data)
                    })
                  }
                break
                default:
                  geometry.textureMode = 'image'
                  if(0&&involveCache && (cacheItem=cache.textures.filter(v=>v.url==textureURL)).length){
                    dset.texture = cacheItem[0].texture
                    var image = cacheItem[0].resource
                    dset.resource = image
                    gl.activeTexture(gl.TEXTURE0)
                    BindImage(gl, image, dset.texture, geometry.textureMode, -1, {map: textureURL})
                  }else{
                    var image = new Image()
                    geometry.image = image
                    cache.textures.push({
                      url: textureURL,
                      resource: image,
                      texture: dset.texture
                    })
                    image.onload = async () => {
                      gl.activeTexture(gl.TEXTURE0)
                      BindImage(gl, image,
                        dset.texture, geometry.textureMode, -1, {map: textureURL})
                    }
                    fetch(textureURL).then(res=>res.blob()).then(data => {
                      image.src = URL.createObjectURL(data)
                    })
                  }
                break
              }
            }
          }
          gl.useProgram(dset.program)
          gl.activeTexture(gl.TEXTURE0)
          gl.uniform1i(dset.locTexture, 0)
          gl.bindTexture(gl.TEXTURE_2D, dset.texture)


          if(geometry.heightMapIsCanvas){
            dset.heightResource = heightMapURL
          }else if(heightMapURL){
            if(IsArray(heightMapURL)){
              geometry.heightTextureMode = 'heightmapDataArray'
              geometry.heightmapIsDataArray = true
              BindImage(gl, '',  dset.texture, geometry.heightTextureMode, 0, {map: heightMapURL})
            }else{
              dset.heightMapURL = heightMapURL
              let l
              let suffix = typeof heightMapURL != 'object' ? (l=heightMapURL.split('.'))[l.length-1].toLowerCase() : ''
              switch(suffix){
                case 'mp4': case 'webm': case 'avi': case 'mkv': case 'ogv':
                  geometry.heightTextureMode = 'video'
                  if(involveCache && (cacheItem=cache.textures.filter(v=>v.url == dset.heightMapURL)).length){
                    console.log('found video in cache... using it')
                    dset.heightResource = cacheItem[0].resource
                    //dset.heightResource.playbackRate = dset.heightResource.defaultPlaybackRate = geometry.playbackSpeed
                    dset.heightTexture = cacheItem[0].texture
                    //gl.activeTexture(gl.TEXTURE4)
                    //BindImage(gl, dset.heightResource, dset.heightTexture, geometry.heightTextureMode, -1, {heightMapURL})
                  }else{
                    dset.heightResource = document.createElement('video')
                    dset.heightResource.muted = true
                    dset.heightResource.addEventListener('canplay', () =>{
                      dset.heightResource.playbackRate = dset.heightResource.defaultPlaybackRate = geometry.playbackSpeed
                    })
                    dset.heightResource.loop = true
                    if(!geometry.muted && !audioConsent) {
                      audioConsent = true
                      GenericPopup('play audio OK?', true, ()=>{
                        dset.heightResource.muted = false
                        dset.heightResource.currentTime = 0
                        //dset.heightResource.playbackRate = dset.heightResource.defaultPlaybackRate = dset.heightResource.playbackSpeed
                        dset.heightResource.play()
                      })
                    }
                    dset.heightResource.playbackRate = dset.heightResource.defaultPlaybackRate = geometry.playbackSpeed
                    dset.heightResource.oncanplay = async () => {
                      dset.heightResource.play()
                    }
                    //gl.activeTexture(gl.TEXTURE4)
                    //BindImage(gl, dset.heightResource, dset.heightTexture, geometry.heightTextureMode, -1, {heightMapURL})
                    cache.textures.push({
                      url: heightMapURL,
                      resource: dset.heightResource,
                      texture: dset.heightTexture
                    })
                    fetch(heightMapURL).then(res=>res.blob()).then(data => {
                      dset.heightResource.src = URL.createObjectURL(data)
                    })
                  }
                break
                default:
                  geometry.heightTextureMode = 'heightImage'
                  if(0&&involveCache && (cacheItem=cache.textures.filter(v=>v.url==heightMapURL)).length){
                    dset.heightTexture = cacheItem[0].texture
                    var heightImage = cacheItem[0].resource
                    dset.heightResource = heightImage
                    gl.activeTexture(gl.TEXTURE4)
                    BindImage(gl, heightImage, dset.heightTexture, geometry.heightTextureMode, -1, {heightMapURL})
                  }else{
                    var heightImage = new Image()
                    dset.heightResource = heightImage
                    cache.textures.push({
                      url: heightMapURL,
                      resource: heightImage,
                      texture: dset.heightTexture
                    })
                    
                    heightImage.onload = async () => {
                      gl.useProgram(dset.program)
                      gl.activeTexture(gl.TEXTURE4)
                      gl.uniform1i(dset.locHeightMap, 4)
                      BindImage(gl, heightImage,
                         dset.heightTexture, geometry.heightTextureMode, -1, {heightMapURL})
                      gl.activeTexture(gl.TEXTURE0)
                    }
                    
                    fetch(heightMapURL).then(res=>res.blob()).then(data => {
                      heightImage.src = URL.createObjectURL(data)
                    })
                  }
                break
              }
            }
          }
          //gl.useProgram( dset.program )
          //gl.activeTexture(gl.TEXTURE4)
          //gl.uniform1i(dset.locHeightMap, 4)
          //gl.bindTexture(gl.TEXTURE_2D, dset.heightTexture)
          //gl.activeTexture(gl.TEXTURE0)
          
          
          gl.useProgram(dset.program)

          dset.locCamPos         = gl.getUniformLocation(dset.program, "camPos")
          dset.locCamOri         = gl.getUniformLocation(dset.program, "camOri")
          dset.locGeoPos         = gl.getUniformLocation(dset.program, "geoPos")
          dset.locGeoOri         = gl.getUniformLocation(dset.program, "geoOri")
          dset.locFov            = gl.getUniformLocation(dset.program, "fov")
          dset.locRenderNormals  = gl.getUniformLocation(dset.program, "renderNormals")
          gl.uniform3f(dset.locCamPos,        renderer.x, renderer.y, renderer.z)
          gl.uniform3f(dset.locCamOri,        renderer.roll, renderer.pitch, renderer.yaw)
          gl.uniform3f(dset.locGeoPos,        geometry.x, geometry.y, geometry.z)
          gl.uniform3f(dset.locGeoOri,        geometry.roll, geometry.pitch, geometry.yaw)
          gl.uniform1f(dset.locFov,           renderer.fov)
          gl.uniform1f(dset.locRenderNormals, 0)
        }
      }else{
        var info = gl.getProgramInfoLog(dset.program)
        var vshaderInfo = gl.getShaderInfoLog(vertexShader)
        var fshaderInfo = gl.getShaderInfoLog(fragmentShader)
        console.error(`bad shader :( ${info}`)
        console.error(`vShader info : ${vshaderInfo}`, ret.vert)
        console.error(`fShader info : ${fshaderInfo}`, ret.frag)
      }
    }
  }
  
  return ret
}

const ApplyShapeData = shape => {
  
  
  if(!shape?.shapeData || !shape?.shapeData.length) return
  var l1, l2, x, y, z, p, d
  
  ProcessShapeArray(shape)
  shape.shapeData.map((subShape, sidx) => {
    subShape.moffsetx = 0
    subShape.moffsety = 0
    subShape.moffsetz = 0
    subShape.mpitch = 0
    subShape.mroll = 0
    subShape.myaw = 0
    subShape.mx = 0
    subShape.my = 0
    subShape.mz = 0
    subShape.offsetx = 0
    subShape.offsety = 0
    subShape.offsetz = 0
    subShape.ox = subShape.wx
    subShape.oy = subShape.wy
    subShape.oz = subShape.wz
    subShape.x = 0
    subShape.y = 0
    subShape.z = 0
    subShape.roll = 0
    subShape.pitch = 0
    subShape.yaw = 0
    for(var m = 3; m--;){
      switch(m){
        case 0:
          l1 = 'normalVecs';
          l2 = 'nstate';
        break
        case 1:
          l1 = 'vertices';
          l2 = 'vstate';
        break
        case 2:
          l1 = 'flatShadingNormalVecs';
          l2 = 'fsnvstate';
        break
      }
      shape[l2] = shape[l1]
      shape[l1] = new Float32Array(shape[l1])
    }
  })
}

const ProcessShapeArray = shape => {
  var data = shape.shapeData
  var tx, ty, tz, x, y, z, p, d
  
  if(shape.isSprite){
    shape.shapeArrayIsSprite = true
    shape.isSprite = false
  }

  if(shape.shapeArrayIsSprite){
    shape.disableDepthTest = true
  }
  
  const SyncShapeData = shpIdx => {
    data[shpIdx].mx = data[shpIdx].x
    data[shpIdx].my = data[shpIdx].y
    data[shpIdx].mz = data[shpIdx].z
    data[shpIdx].wx = data[shpIdx].x + data[shpIdx].ox + data[shpIdx].offsetx
    data[shpIdx].wy = data[shpIdx].y + data[shpIdx].oy + data[shpIdx].offsety 
    data[shpIdx].wz = data[shpIdx].z + data[shpIdx].oz + data[shpIdx].offsetz
    data[shpIdx].mroll  = data[shpIdx].roll
    data[shpIdx].mpitch = data[shpIdx].pitch
    data[shpIdx].myaw   = data[shpIdx].yaw
  }
  for(var i = 0; i < shape.vertices.length; i += shape.stride){
    var shpIdx = i/shape.stride
    if(data[shpIdx].moffsetx != data[shpIdx].offsetx ||
       data[shpIdx].moffsety != data[shpIdx].offsety ||
       data[shpIdx].moffsetz != data[shpIdx].offsetz){
      tx = data[shpIdx].offsetx
      ty = data[shpIdx].offsety
      tz = data[shpIdx].offsetz
      for(var k = 0; k < shape.stride; k+=3){
        shape.offsets[i + k + 0] = tx
        shape.offsets[i + k + 1] = ty
        shape.offsets[i + k + 2] = tz
      }
      data[shpIdx].moffsetx = data[shpIdx].offsetx
      data[shpIdx].moffsety = data[shpIdx].offsety
      data[shpIdx].moffsetz = data[shpIdx].offsetz
      SyncShapeData(shpIdx)
    }
    if((shape.shapeArrayIsSprite &&
       (shape.renderer.x     != shape.renderer.oCamX ||
        shape.renderer.y     != shape.renderer.oCamY ||
        shape.renderer.z     != shape.renderer.oCamZ ||
        shape.renderer.roll  != shape.renderer.oCamRoll ||
        shape.renderer.pitch != shape.renderer.oCamPitch ||
        shape.renderer.yaw   != shape.renderer.oCamYaw ||
        shape.x             != shape.ox ||
        shape.y             != shape.oy ||
        shape.z             != shape.oz ||
        shape.roll          != shape.oRoll ||
        shape.pitch         != shape.oPitch ||
        shape.yaw           != shape.oYaw)) ||
       data[shpIdx].mx      != data[shpIdx].x ||
       data[shpIdx].my      != data[shpIdx].y ||
       data[shpIdx].mz      != data[shpIdx].z ||
       data[shpIdx].mroll   != data[shpIdx].roll ||
       data[shpIdx].mpitch  != data[shpIdx].pitch ||
       data[shpIdx].myaw    != data[shpIdx].yaw){
      tx = data[shpIdx].ox
      ty = data[shpIdx].oy
      tz = data[shpIdx].oz
      var roll, pitch, yaw, rotationMode
      if(shape.shapeArrayIsSprite && 
         !shape.overrideSpriteShapeArrayOrientation){
        // to-do:
        // subtract out shapeArray orientation for sprites.
        // works currently, unless shape is reoriented.
        pitch = (-shape.renderer.pitch) * (shape.renderer.cameraMode == 'fps' ? 1 : -1) - shape.pitch
        yaw   = (-shape.renderer.yaw) - shape.yaw
        roll  = (shape.renderer.roll)  - shape.roll
        rotationMode = 1
      }else{
        roll  = data[shpIdx].roll
        pitch = data[shpIdx].pitch
        yaw   = data[shpIdx].yaw
        rotationMode = shape.rotationMode
      }
      for(var k = 0; k < shape.stride; k+=3){
        for(var m = 3; m-->0;){
          var l
          switch(m){
            case 0: l = 'nvstate'; break
            case 1: l = 'vstate'; break
            case 2: l = 'fsnvstate'; break
          }
          x = shape[l][i + k + 0] - tx * m
          y = shape[l][i + k + 1] - ty * m
          z = shape[l][i + k + 2] - tz * m
          switch(rotationMode){
            case 0:
              p = Math.atan2(x, y) + roll
              d = Math.hypot(x, y)
              x = S(p) * d
              y = C(p) * d
              z = z
              p = Math.atan2(x, z) + yaw
              d = Math.hypot(x, z)
              x = S(p) * d
              y = y
              z = C(p) * d
              p = Math.atan2(y, z) + pitch
              d = Math.hypot(y, z)
              x = x
              y = S(p) * d
              z = C(p) * d
            break
            case 1:
              p = Math.atan2(y, z) + pitch
              d = Math.hypot(y, z)
              x = x
              y = S(p) * d
              z = C(p) * d
              p = Math.atan2(x, z) + yaw
              d = Math.hypot(x, z)
              x = S(p) * d
              y = y
              z = C(p) * d
              p = Math.atan2(x, y) + roll
              d = Math.hypot(x, y)
              x = S(p) * d
              y = C(p) * d
              z = z
            break
            case 2: case 3:
              p = Math.atan2(x, y) + roll
              d = Math.hypot(x, y)
              x = S(p) * d
              y = C(p) * d
              z = z
              p = Math.atan2(y, z) + pitch
              d = Math.hypot(y, z)
              x = x
              y = S(p) * d
              z = C(p) * d
              p = Math.atan2(x, z) + yaw
              d = Math.hypot(x, z)
              x = S(p) * d
              y = y
              z = C(p) * d
            break
          }
          switch(m){
            case 0: l = 'normalVecs'; break
            case 1: l = 'vertices'; break
            case 2: l = 'flatShadingNormalVecs'; break
          }
          //var l = m ? 'vertices' : 'normalVecs'
          shape[l][i + k + 0] = x + (tx + data[shpIdx].x) * m
          shape[l][i + k + 1] = y + (ty + data[shpIdx].y) * m
          shape[l][i + k + 2] = z + (tz + data[shpIdx].z) * m
          if(shape.showNormals){
            x = shape.nstate[(i + k) * 2 + 0 + m * 3] - tx
            y = shape.nstate[(i + k) * 2 + 1 + m * 3] - ty
            z = shape.nstate[(i + k) * 2 + 2 + m * 3] - tz
            switch(shape.rotationMode){
              case 0:
                p = Math.atan2(x, y) + roll
                d = Math.hypot(x, y)
                x = S(p) * d
                y = C(p) * d
                z = z
                p = Math.atan2(x, z) + yaw
                d = Math.hypot(x, z)
                x = S(p) * d
                y = y
                z = C(p) * d
                p = Math.atan2(y, z) + pitch
                d = Math.hypot(y, z)
                x = x
                y = S(p) * d
                z = C(p) * d
              break
              case 1:
                p = Math.atan2(y, z) + pitch
                d = Math.hypot(y, z)
                x = x
                y = S(p) * d
                z = C(p) * d
                p = Math.atan2(x, z) + yaw
                d = Math.hypot(x, z)
                x = S(p) * d
                y = y
                z = C(p) * d
                p = Math.atan2(x, y) + roll
                d = Math.hypot(x, y)
                x = S(p) * d
                y = C(p) * d
                z = z
              break
              case 2: case 3:
                p = Math.atan2(x, y) + roll
                d = Math.hypot(x, y)
                x = S(p) * d
                y = C(p) * d
                z = z
                p = Math.atan2(y, z) + pitch
                d = Math.hypot(y, z)
                x = x
                y = S(p) * d
                z = C(p) * d
                p = Math.atan2(x, z) + yaw
                d = Math.hypot(x, z)
                x = S(p) * d
                y = y
                z = C(p) * d
              break
            }
            shape.normals[(i + k) * 2 + 0 + m * 3] = x + tx
            shape.normals[(i + k) * 2 + 1 + m * 3] = y + ty
            shape.normals[(i + k) * 2 + 2 + m * 3] = z + tz
          }
        }
      }
      SyncShapeData(shpIdx)
    }
  }
  shape.renderer.oCamX     = shape.renderer.x
  shape.renderer.oCamY     = shape.renderer.y
  shape.renderer.oCamZ     = shape.renderer.z
  shape.renderer.oCamRoll  = shape.renderer.roll
  shape.renderer.oCamPitch = shape.renderer.pitch
  shape.renderer.oCamYaw   = shape.renderer.yaw
  shape.oX      = shape.x
  shape.oY      = shape.y
  shape.oZ      = shape.z
  shape.oRoll   = shape.roll
  shape.oPitch  = shape.pitch
  shape.oYaw    = shape.yaw
}


const ShapeFromArray = async (shape, pointArray, options={}) => {
  
  var geometryData = { vertices: [], normals: [], normalVecs: [], uvs: [], flatShadingNormalVecs: [] }
  var stride    = shape.vertices.length
  var v         = shape.vertices
  var n         = shape.normals
  var uv        = shape.uvs
  var nv        = shape.normalVecs
  var fsnv      = shape.flatShadingNormalVecs
  var stride    = shape.vertices.length
  var shapeData = []
  pointArray.map((par, i) => {
    var tx = par[0]
    var ty = par[1]
    var tz = par[2]
    for(var j = 0; j < v.length; j+=3){
      geometryData.vertices.push(tx+v[j+0], ty+v[j+1], tz+v[j+2])
      if(n)    geometryData.normals.push(tx+n[j*2+0], ty+n[j*2+1], tz+n[j*2+2])
      if(n)    geometryData.normals.push(tx+n[j*2+3], ty+n[j*2+4], tz+n[j*2+5])
      if(uv)   geometryData.uvs.push(uv[j/3*2+0], tx+uv[j/3*2+1])
      if(nv)   geometryData.normalVecs.push(nv[j+0], nv[j+1], nv[j+2])
      if(fsnv) geometryData.flatShadingNormalVecs.push(fsnv[j+0], fsnv[j+1], fsnv[j+2])
    }
    shapeData.push({
      ox: tx, oy: ty, oz: tz,
      wx: tx, wy: ty, wz: tz,
      x:    0, y: 0,     z: 0,
      roll: 0, pitch: 0, yaw: 0,
      mx: tx, my: ty, mz: tz,
      mroll: 0, mpitch: 0, myaw: 0,
      moffsetx: 0, moffsety: 0, moffsetz: 0,
      offsetx: 0, offsety: 0, offsetz: 0,
    })
  })
  if(typeof options?.shapeData != 'undefined') {
    options.shapeData.forEach((obj, idx) => {
      Object.keys(obj).forEach((key, val) =>{
        shapeData[idx][key] = obj[key]
      })
    })
    delete options.shapeData
  }
  var tcan, tshptyp = shape.shapeType, ret, opts = { }
  if(shape.canvasTexture) tcan = shape.canvasTexture
  ;([
    'x', 'y', 'z', 'rows', 'cols', 'size', 'url',
    'roll', 'pitch', 'yaw', 'color', 'colorMix',
    'showNormals', 'exportShape', 'downloadShape',
    'normalAssocs', 'equirectangular', 'flipNormals',
    'textureMode', 'isLight', 'playbackSpeed',
    'disableDepthTest', 'lum', 'alpha', 'involveCache',
    'isParticle', 'isLine', 'penumbra', 'wireframe',
    'canvasTextureMix', 'showBounding',
    'boundingColor', 'heightMap', 'heightMapIntensity',
    'heightMapIsCanvas', 'equirectangularHeightmap',
    'isFromZip', 'rotationMode', 'overrideSpriteShapeArrayOrientation',
    'mapIsDataArray', 'dataArrayFormat', 'maxHeightmap',
    'dataArrayWidth', 'dataArrayHeight', 'preComputeNormalAssocs',
    'heightmapIsDataArray', 'heightmapDataArrayFormat',
    'heightmapDataArrayWidth', 'heightmapDataArrayHeight',
    'rebindTextures', 'exportAsOBJ', 'downloadAsOBJ',
    'resolved','map', 'omap', 'video', 'muted', 'partitionSize',
    'partitionRadius'
  ]).forEach(key => { opts[key] = shape[key] })
  opts.name = shape.name
  Object.keys(options).forEach((key, idx) => {
    //if(key != 'shapeData') opts[key] = options[key]
    opts[key] = options[key]
  })
  if(shape.canvasTexture) opts.canvasTexture = shape.canvasTexture
  opts.shapeType ='custom shape'
  if(shape.isSprite) {
    shape.shapeArrayIsSprite = true
    opts.shapeArrayIsSprite = true
    opts.isSprite = false
    //shape.isSprite = false
  }else{
    //shape.shapeArrayIsSprite = false
    //opts.shapeArrayIsSprite = false
  }
  opts.geometryData = geometryData
  await LoadGeometry(shape.renderer, opts).then(async geometry => {
    for(var i = 0; i < geometry.vertices.length; i+= stride){
      for(var j = 0; j < stride; j+=3){
        var k = (i + j) / 3 * 2
        geometry.uvs[k+0] = shape.uvs[k%shape.uvs.length+0]
        geometry.uvs[k+1] = shape.uvs[k%shape.uvs.length+1]
      }
    }
    
    geometry.vstate    = structuredClone(geometry.vertices)
    geometry.nstate    = structuredClone(geometry.normals)
    geometry.uvs       = structuredClone(geometry.uvs)
    geometry.nvstate   = structuredClone(geometry.normalVecs)
    geometry.fsnvstate = structuredClone(geometry.flatShadingNormalVecs)
    
    geometry.shapeType    = tshptyp
    geometry.stride       = stride
    geometry.isShapeArray = true
    if(opts.shapeArrayIsSprite) geometry.shapeArrayIsSprite = true
    ret = geometry
    ret.shapeData = shapeData
  })
  
  return ret
}

const ShapeToLines = async (shape, options={}) => {
  
  var keepDuplicates = false
  var closePaths     = true
  var tgd            = []

  var lO = {
    size      : 1,
    alpha     : .8,
    penumbra  : .5,
    shapeType : 'lines',
    color     : 0xffffff,
  }
  
  
  Object.keys(shape).forEach((key, idx) => {
    switch(key.toLowerCase()){
      case 'shapetype' : break
      case 'x':
      case 'y':
      case 'z':
      case 'roll':
      case 'pitch':
      case 'yaw':
        lO[key] = shape[key]; break
      break
      default: break
    }
  })
  
  Object.keys(options).forEach((key, idx) => {
    switch(key.toLowerCase()){
      case 'shapetype' : break
      case 'closepaths' : closePaths = options[key]; break
      default          : lO[key] = options[key]; break
    }
  })
  
  const unique = (a,b,c,d,e,f) => {
    var X1, Y1, Z1, X2, Y2, Z2, X3, Y3, Z3
    var ret = true
    var v = tgd
    for(var i = 0; ret && i<v.length; i+=6){
      X1 = v[i+0], Y1 = v[i+1], Z1 = v[i+2]
      X2 = v[i+3], Y2 = v[i+4], Z2 = v[i+5]
      if((X1 == a && Y1 == b && Z1 == c &&
          X2 == d && Y2 == e && Z2 == f) ||
         (X1 == d && Y1 == e && Z1 == f &&
          X2 == a && Y2 == b && Z2 == c)) ret = false
    }
    return ret
  }

  var v = shape.vertices, a
  for(var i = 0; i < v.length; i += 9){
    var X1, Y1, Z1, X2, Y2, Z2, X3, Y3, Z3
    X1 = -v[i+0], Y1 = -v[i+1], Z1 = -v[i+2]
    X2 = -v[i+3], Y2 = -v[i+4], Z2 = -v[i+5]
    X3 = -v[i+6], Y3 = -v[i+7], Z3 = -v[i+8]
    a = []
    if(keepDuplicates || unique(X1,Y1,Z1, X2,Y2,Z2)) a.push(X1,Y1,Z1, X2,Y2,Z2)
    if(keepDuplicates || unique(X2,Y2,Z2, X3,Y3,Z3)) a.push(X2,Y2,Z2, X3,Y3,Z3)
    if(closePaths) {
      if(keepDuplicates || unique(X3,Y3,Z3, X1,Y1,Z1)) a.push(X3,Y3,Z3, X1,Y1,Z1)
    }
    tgd.push(...a)
  }
  var geometryData = []
  for(var i = 0; i < tgd.length; i+=3) 
    geometryData.push([tgd[i+0],tgd[i+1],tgd[i+2]])
  
  lO.geometryData = geometryData
  var ret = { shape: null }
  await LoadGeometry(shape.renderer, lO).then( geo => {
    ret.shape = geo
  })
  return ret
}


const IsPolyhedron = shapeType => {
  var ret
  switch(shapeType){
    case 'tetrahedron'  : ret = true; break
    case 'cube'         : ret = true; break
    case 'octahedron'   : ret = true; break
    case 'dodecahedron' : ret = true; break
    case 'icosahedron'  : ret = true; break
    case 'tetrahedron'  : ret = true; break
    case 'dynamic'      : ret = false; break
    default: ret = false; break
  }
  return ret
}

const GeometryFromRaw = (raw, texCoords, size, subs,
                         sphereize, flipNormals,
                         quads=false, shapeType='') => {
  var j, i, X, Y, Z, b, l
  var a = []
  var f = []
  var e = raw
  var geometry = []
  
  var hint = `${shapeType}_${subs}`;
  var shape
  var isPolyhedron = IsPolyhedron(shapeType)
  switch(shapeType){
    case 'obj': shape = subbed(0, 1, sphereize, e, texCoords, hint); break
    default: shape = subbed(subs + (isPolyhedron?1:0), 1, sphereize, e, texCoords, hint); break
  }
  
  shape.map((v, vidx) => {
    var verts = v.verts //!flipNormals ? shape[shape.length-vidx-1].verts : v.verts
    verts.map(q=>{
      X = q[0] *= size
      Y = q[1] *= size
      Z = q[2] *= size
    })
    if(quads || verts.length == 4){
      a.push(verts[2],verts[1],verts[0],
                 verts[0],verts[3],verts[2])
      if(typeof v.uvs != 'undefined' && v.uvs.length)
          f.push(v.uvs[2],v.uvs[1],v.uvs[0],
                     v.uvs[0],v.uvs[3],v.uvs[2])
    }else{
      a.push(...verts)
      if(typeof v.uvs != 'undefined' && v.uvs.length)
        f.push(...v.uvs)
    }
  })
  
  for(i = 0; i < a.length; i++){
    var normal
    j = i/3 | 0
    b = [a[j*3+2], a[j*3+1], a[j*3+0]]
    if(!(i%3)){
      normal = Normal(b, false)//isPolyhedron)
      if(flipNormals){
        normal[3] = normal[0] - (normal[0]-normal[3])
        normal[4] = normal[1] - (normal[1]-normal[4])
        normal[5] = normal[2] - (normal[2]-normal[5])
      }
    }
    l = flipNormals ? a.length - i - 1 : i
    geometry.push({
      position: a[l],
      normal: [...a[l],
               a[l][0] - (normal[3]-normal[0]),
               a[l][1] - (normal[4]-normal[1]),
               a[l][2] - (normal[5]-normal[2])],
      texCoord: f[l],
    })
  }
  
  return {
    geometry
  }
}

const subbed = (subs, size, sphereize, shape, texCoords, hint='') => {

  var base, baseTexCoords, l, X, Y, Z
  var X1, Y1, Z1, X2, Y2, Z2, X3, Y3, Z3
  var X4, Y4, Z4, X5, Y5, Z5, X6, Y6, Z6
  var tX1, tY1, tX2, tY2, tX3, tY3
  var tX4, tY4, tX5, tY5, tX6, tY6
  var mx1, my1, mz1, mx2, my2, mz2, mx3, my3, mz3
  var mx4, my4, mz4, mx5, my5, mz5, mx6, my6, mz6
  var tmx1, tmy1, tmx2, tmy2, tmx3, tmy3
  var tmx4, tmy4, tmx5, tmy5, tmx6, tmy6
  var cx, cy, cz, ip1, ip2, a, ta
  var tcx, tcy, tv
  var resolved = false
  if(0 && subs > 1 && hint){
    var fileBase
    switch(hint){
      case 'tetrahedron_0': resolved = true; fileBase = hint; break
      case 'tetrahedron_1': resolved = true; fileBase = hint; break
      case 'tetrahedron_2': resolved = true; fileBase = hint; break
      case 'tetrahedron_3': resolved = true; fileBase = hint; break
      case 'tetrahedron_4': resolved = true; fileBase = hint; break
      case 'cube_0': resolved = true; fileBase = hint; break
      case 'cube_1': resolved = true; fileBase = hint; break
      case 'cube_2': resolved = true; fileBase = hint; break
      case 'cube_3': resolved = true; fileBase = hint; break
      case 'cube_4': resolved = true; fileBase = hint; break
      case 'octahedron_0': resolved = true; fileBase = hint; break
      case 'octahedron_1': resolved = true; fileBase = hint; break
      case 'octahedron_2': resolved = true; fileBase = hint; break
      case 'octahedron_3': resolved = true; fileBase = hint; break
      case 'octahedron_4': resolved = true; fileBase = hint; break
      case 'dodecahedron_0': resolved = true; fileBase = hint; break
      case 'dodecahedron_1': resolved = true; fileBase = hint; break
      case 'dodecahedron_2': resolved = true; fileBase = hint; break
      case 'dodecahedron_3': resolved = true; fileBase = hint; break
      case 'dodecahedron_4': resolved = true; fileBase = hint; break
      case 'icosahedron_0': resolved = true; fileBase = hint; break
      case 'icosahedron_1': resolved = true; fileBase = hint; break
      case 'icosahedron_2': resolved = true; fileBase = hint; break
      case 'icosahedron_3': resolved = true; fileBase = hint; break
      case 'icosahedron_4': resolved = true; fileBase = hint; break
    }
    
    if(resolved){
      var url = `${ModuleBase}/prebuilt%20shapes/`
      fetch(`${url}${fileBase}_full.json`).then(res=>res.json()).then(data=>{
        shape     = data.shape
        texCoords = data.texCoords
      })
    }
  }
  if(!resolved){
    for(var m=subs; m--;){
      base = shape
      baseTexCoords = texCoords
      shape = []
      texCoords = []
      base.map((v, i) => {
        l = 0
        X1 = v[l][0]
        Y1 = v[l][1]
        Z1 = v[l][2]
        if(baseTexCoords.length && baseTexCoords[i].length>l){
          tv = baseTexCoords[i]
          tX1 = tv[l][0]
          tY1 = tv[l][1]
        }
        l = 1
        X2 = v[l][0]
        Y2 = v[l][1]
        Z2 = v[l][2]
        if(baseTexCoords.length && baseTexCoords[i].length>l){
          tX2 = tv[l][0]
          tY2 = tv[l][1]
        }
        l = 2
        X3 = v[l][0]
        Y3 = v[l][1]
        Z3 = v[l][2]
        if(baseTexCoords.length && baseTexCoords[i].length>l){
          tX3 = tv[l][0]
          tY3 = tv[l][1]
        }
        if(v.length > 3){
          l = 3
          X4 = v[l][0]
          Y4 = v[l][1]
          Z4 = v[l][2]
          if(baseTexCoords.length && baseTexCoords[i].length>l){
            tX4 = tv[l][0]
            tY4 = tv[l][1]
          }
          if(v.length > 4){
            l = 4
            X5 = v[l][0]
            Y5 = v[l][1]
            Z5 = v[l][2]
            if(baseTexCoords.length && baseTexCoords[i].length>l){
              tX5 = tv[l][0]
              tY5 = tv[l][1]
            }
            if(v.length > 5){
              l = 5
              X6 = v[l][0]
              Y6 = v[l][1]
              Z6 = v[l][2]
              if(baseTexCoords.length && baseTexCoords[i].length>l){
                tX6 = tv[l][0]
                tY6 = tv[l][1]
              }
            }
          }
        }
        mx1 = (X1+X2)/2
        my1 = (Y1+Y2)/2
        mz1 = (Z1+Z2)/2
        mx2 = (X2+X3)/2
        my2 = (Y2+Y3)/2
        mz2 = (Z2+Z3)/2

        if(typeof tX1 != 'undefined'){
          tmx1 = (tX1+tX2)/2
          tmy1 = (tY1+tY2)/2
          tmx2 = (tX2+tX3)/2
          tmy2 = (tY2+tY3)/2
        }
        a = []
        ta = []
        switch(v.length){
          case 3:
            mx3 = (X3+X1)/2
            my3 = (Y3+Y1)/2
            mz3 = (Z3+Z1)/2
            if(typeof tX1 != 'undefined'){
              tmx3 = (tX3+tX1)/2
              tmy3 = (tY3+tY1)/2
              X = tX1, Y = tY1, ta.push([X,Y])
              X = tmx1, Y = tmy1, ta.push([X,Y])
              X = tmx3, Y = tmy3, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
              X = tmx1, Y = tmy1, ta.push([X,Y])
              X = tX2, Y = tY2, ta.push([X,Y])
              X = tmx2, Y = tmy2, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
              X = tmx3, Y = tmy3, ta.push([X,Y])
              X = tmx2, Y = tmy2, ta.push([X,Y])
              X = tX3, Y = tY3, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
              X = tmx1, Y = tmy1, ta.push([X,Y])
              X = tmx2, Y = tmy2, ta.push([X,Y])
              X = tmx3, Y = tmy3, ta.push([X,Y])
              texCoords.push(ta)
            }
            
            X = X1, Y = Y1, Z = Z1, a.push([X,Y,Z])
            X = mx1, Y = my1, Z = mz1, a.push([X,Y,Z])
            X = mx3, Y = my3, Z = mz3, a.push([X,Y,Z])
            shape.push(a)
            a = []
            
            X = mx1, Y = my1, Z = mz1, a.push([X,Y,Z])
            X = X2, Y = Y2, Z = Z2, a.push([X,Y,Z])
            X = mx2, Y = my2, Z = mz2, a.push([X,Y,Z])
            shape.push(a)
            a = []
            
            X = mx3, Y = my3, Z = mz3, a.push([X,Y,Z])
            X = mx2, Y = my2, Z = mz2, a.push([X,Y,Z])
            X = X3, Y = Y3, Z = Z3, a.push([X,Y,Z])
            shape.push(a)
            a = []
            
            X = mx1, Y = my1, Z = mz1, a.push([X,Y,Z])
            X = mx2, Y = my2, Z = mz2, a.push([X,Y,Z])
            X = mx3, Y = my3, Z = mz3, a.push([X,Y,Z])
            shape.push(a)

            break
          case 4:
            mx3 = (X3+X4)/2
            my3 = (Y3+Y4)/2
            mz3 = (Z3+Z4)/2
            mx4 = (X4+X1)/2
            my4 = (Y4+Y1)/2
            mz4 = (Z4+Z1)/2
            if(typeof tX1 != 'undefined'){
              tmx3 = (tX3+tX4)/2
              tmy3 = (tY3+tY4)/2
              tmx4 = (tX4+tX1)/2
              tmy4 = (tY4+tY1)/2
              tcx = (tX1+tX2+tX3+tX4)/4
              tcy = (tY1+tY2+tY3+tY4)/4
              X = tX1, Y = tY1, ta.push([X,Y])
              X = tmx1, Y = tmy1, ta.push([X,Y])
              X = tcx, Y = tcy, ta.push([X,Y])
              X = tmx4, Y = tmy4, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
              X = tmx1, Y = tmy1, ta.push([X,Y])
              X = tX2, Y = tY2, ta.push([X,Y])
              X = tmx2, Y = tmy2, ta.push([X,Y])
              X = tcx, Y = tcy, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
              X = tcx, Y = tcy, ta.push([X,Y])
              X = tmx2, Y = tmy2, ta.push([X,Y])
              X = tX3, Y = tY3, ta.push([X,Y])
              X = tmx3, Y = tmy3, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
              X = tmx4, Y = tmy4, ta.push([X,Y])
              X = tcx, Y = tcy, ta.push([X,Y])
              X = tmx3, Y = tmy3, ta.push([X,Y])
              X = tX4, Y = tY4, ta.push([X,Y])
              texCoords.push(ta)
            }

            cx = (X1+X2+X3+X4)/4
            cy = (Y1+Y2+Y3+Y4)/4
            cz = (Z1+Z2+Z3+Z4)/4

            X = X1, Y = Y1, Z = Z1, a.push([X,Y,Z])
            X = mx1, Y = my1, Z = mz1, a.push([X,Y,Z])
            X = cx, Y = cy, Z = cz, a.push([X,Y,Z])
            X = mx4, Y = my4, Z = mz4, a.push([X,Y,Z])
            shape.push(a)
            a = []

            X = mx1, Y = my1, Z = mz1, a.push([X,Y,Z])
            X = X2, Y = Y2, Z = Z2, a.push([X,Y,Z])
            X = mx2, Y = my2, Z = mz2, a.push([X,Y,Z])
            X = cx, Y = cy, Z = cz, a.push([X,Y,Z])
            shape.push(a)
            a = []

            X = cx, Y = cy, Z = cz, a.push([X,Y,Z])
            X = mx2, Y = my2, Z = mz2, a.push([X,Y,Z])
            X = X3, Y = Y3, Z = Z3, a.push([X,Y,Z])
            X = mx3, Y = my3, Z = mz3, a.push([X,Y,Z])
            shape.push(a)
            a = []

            X = mx4, Y = my4, Z = mz4, a.push([X,Y,Z])
            X = cx, Y = cy, Z = cz, a.push([X,Y,Z])
            X = mx3, Y = my3, Z = mz3, a.push([X,Y,Z])
            X = X4, Y = Y4, Z = Z4, a.push([X,Y,Z])
            shape.push(a)

            break
          case 5:
            cx = (X1+X2+X3+X4+X5)/5
            cy = (Y1+Y2+Y3+Y4+Y5)/5
            cz = (Z1+Z2+Z3+Z4+Z5)/5

            if(typeof tX1 != 'undefined'){
              tcx = (tX1+tX2+tX3+tX4+tX5)/5
              tcy = (tY1+tY2+tY3+tY4+tY5)/5
              tmx3 = (tX3+tX4)/2
              tmy3 = (tY3+tY4)/2
              tmx4 = (tX4+tX5)/2
              tmy4 = (tY4+tY5)/2
              tmx5 = (tX5+tX1)/2
              tmy5 = (tY5+tY1)/2
              X = tX1, Y = tY1, ta.push([X,Y])
              X = tX2, Y = tY2, ta.push([X,Y])
              X = tcx, Y = tcy, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
              X = tX2, Y = tY2, ta.push([X,Y])
              X = tX3, Y = tY3, ta.push([X,Y])
              X = tcx, Y = tcy, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
              X = tX3, Y = tY3, ta.push([X,Y])
              X = tX4, Y = tY4, ta.push([X,Y])
              X = tcx, Y = tcy, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
              X = tX4, Y = tY4, ta.push([X,Y])
              X = tX5, Y = tY5, ta.push([X,Y])
              X = tcx, Y = tcy, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
              X = tX5, Y = tY5, ta.push([X,Y])
              X = tX1, Y = tY1, ta.push([X,Y])
              X = tcx, Y = tcy, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
            }

            mx3 = (X3+X4)/2
            my3 = (Y3+Y4)/2
            mz3 = (Z3+Z4)/2
            mx4 = (X4+X5)/2
            my4 = (Y4+Y5)/2
            mz4 = (Z4+Z5)/2
            mx5 = (X5+X1)/2
            my5 = (Y5+Y1)/2
            mz5 = (Z5+Z1)/2

            X = X1, Y = Y1, Z = Z1, a.push([X,Y,Z])
            X = X2, Y = Y2, Z = Z2, a.push([X,Y,Z])
            X = cx, Y = cy, Z = cz, a.push([X,Y,Z])
            shape.push(a)
            a = []
            
            X = X2, Y = Y2, Z = Z2, a.push([X,Y,Z])
            X = X3, Y = Y3, Z = Z3, a.push([X,Y,Z])
            X = cx, Y = cy, Z = cz, a.push([X,Y,Z])
            shape.push(a)
            a = []
            
            X = X3, Y = Y3, Z = Z3, a.push([X,Y,Z])
            X = X4, Y = Y4, Z = Z4, a.push([X,Y,Z])
            X = cx, Y = cy, Z = cz, a.push([X,Y,Z])
            shape.push(a)
            a = []

            X = X4, Y = Y4, Z = Z4, a.push([X,Y,Z])
            X = X5, Y = Y5, Z = Z5, a.push([X,Y,Z])
            X = cx, Y = cy, Z = cz, a.push([X,Y,Z])
            shape.push(a)
            a = []

            X = X5, Y = Y5, Z = Z5, a.push([X,Y,Z])
            X = X1, Y = Y1, Z = Z1, a.push([X,Y,Z])
            X = cx, Y = cy, Z = cz, a.push([X,Y,Z])
            shape.push(a)
            a = []

          break
          case 6:
            cx = (X1+X2+X3+X4+X5)/5
            cy = (Y1+Y2+Y3+Y4+Y5)/5
            cz = (Z1+Z2+Z3+Z4+Z5)/5

            if(typeof tX1 != 'undefined'){
              tcx = (tX1+tX2+tX3+tX4+tX5+tX6)/6
              tcy = (tY1+tY2+tY3+tY4+tY5+tY6)/6
              tmx3 = (tX3+tX4)/2
              tmy3 = (tY3+tY4)/2
              tmx4 = (tX4+tX5)/2
              tmy4 = (tY4+tY5)/2
              tmx5 = (tX5+tX6)/2
              tmy5 = (tY5+tY6)/2
              tmx6 = (tX6+tX1)/2
              tmy6 = (tY6+tY1)/2
              X = tX1, Y = tY1, ta.push([X,Y])
              X = tX2, Y = tY2, ta.push([X,Y])
              X = tcx, Y = tcy, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
              X = tX2, Y = tY2, ta.push([X,Y])
              X = tX3, Y = tY3, ta.push([X,Y])
              X = tcx, Y = tcy, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
              X = tX3, Y = tY3, ta.push([X,Y])
              X = tX4, Y = tY4, ta.push([X,Y])
              X = tcx, Y = tcy, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
              X = tX4, Y = tY4, ta.push([X,Y])
              X = tX5, Y = tY5, ta.push([X,Y])
              X = tcx, Y = tcy, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
              X = tX5, Y = tY5, ta.push([X,Y])
              X = tX6, Y = tY6, ta.push([X,Y])
              X = tcx, Y = tcy, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
              X = tX6, Y = tY6, ta.push([X,Y])
              X = tX1, Y = tY1, ta.push([X,Y])
              X = tcx, Y = tcy, ta.push([X,Y])
              texCoords.push(ta)
              ta = []
            }

            mx3 = (X3+X4)/2
            my3 = (Y3+Y4)/2
            mz3 = (Z3+Z4)/2
            mx4 = (X4+X5)/2
            my4 = (Y4+Y5)/2
            mz4 = (Z4+Z5)/2
            mx5 = (X5+X6)/2
            my5 = (Y5+Y6)/2
            mz5 = (Z5+Z6)/2
            mx6 = (X6+X1)/2
            my6 = (Y6+Y1)/2
            mz6 = (Z6+Z1)/2

            a = []
            X = X1, Y = Y1, Z = Z1, a.push([X,Y,Z])
            X = X2, Y = Y2, Z = Z2, a.push([X,Y,Z])
            X = cx, Y = cy, Z = cz, a.push([X,Y,Z])
            shape.push(a)
            a = []
            
            X = X2, Y = Y2, Z = Z2, a.push([X,Y,Z])
            X = X3, Y = Y3, Z = Z3, a.push([X,Y,Z])
            X = cx, Y = cy, Z = cz, a.push([X,Y,Z])
            shape.push(a)
            a = []
            
            X = X3, Y = Y3, Z = Z3, a.push([X,Y,Z])
            X = X4, Y = Y4, Z = Z4, a.push([X,Y,Z])
            X = cx, Y = cy, Z = cz, a.push([X,Y,Z])
            shape.push(a)
            a = []

            X = X4, Y = Y4, Z = Z4, a.push([X,Y,Z])
            X = X5, Y = Y5, Z = Z5, a.push([X,Y,Z])
            X = cx, Y = cy, Z = cz, a.push([X,Y,Z])
            shape.push(a)
            a = []

            X = X5, Y = Y5, Z = Z5, a.push([X,Y,Z])
            X = X6, Y = Y6, Z = Z6, a.push([X,Y,Z])
            X = cx, Y = cy, Z = cz, a.push([X,Y,Z])
            shape.push(a)
            a = []

            X = X6, Y = Y6, Z = Z6, a.push([X,Y,Z])
            X = X1, Y = Y1, Z = Z1, a.push([X,Y,Z])
            X = cx, Y = cy, Z = cz, a.push([X,Y,Z])
            shape.push(a)
            a = []

          break
        }
      })
    }
  }

  if(0 && sphereize){
    var d, val
    ip1 = sphereize
    ip2 = 1-sphereize
    for(var m=2; m--;) {
      (m ? shape : texCoords).map(v=>{
        v.map(q=>{
          X = q[0]
          Y = q[1]
          Z = m ? q[2] : 0
          d = Math.hypot(X,Y,Z)
          X /= d
          Y /= d
          Z /= d
          q[0]       = X *= ip1 + d*ip2
          q[1]       = Y *= ip1 + d*ip2
          if(m) q[2] = Z *= ip1 + d*ip2
        })
      })
    }
  }
  
  return shape.map((v, i) => {
    var verts = v//shape[shape.length-i-1]
    return {
      verts,
      uvs: texCoords[i]
    }
  })
}


const Camera = (x=0, y=0, z=0, roll=0, pitch=0, yaw=0) => ({ x, y, z, roll, pitch, yaw })

const GeoSphere = (mx, my, mz, iBc, size) => {
  let X, Y, Z, X1, Y1, Z1, X2, Y2, Z2
  let collapse=0, mind, d, a, b, e
  let B=Array(iBc).fill().map(v=>{
    X = Rn()-.5
    Y = Rn()-.5
    Z = Rn()-.5
    return  [X,Y,Z]
  })
  for(let m=50;m--;){
    B.map((v,i)=>{
      X = v[0]
      Y = v[1]
      Z = v[2]
      B.map((q,j)=>{
        if(j!=i){
          X2=q[0]
          Y2=q[1]
          Z2=q[2]
          d=1+(Math.hypot(X-X2,Y-Y2,Z-Z2)*(3+iBc/80)*3)**3
          X+=(X-X2)*9/d
          Y+=(Y-Y2)*9/d
          Z+=(Z-Z2)*9/d
        }
      })
      d=Math.hypot(X,Y,Z)
      v[0]=X/d
      v[1]=Y/d
      v[2]=Z/d
      if(collapse){
        d=25+Math.hypot(X,Y,Z)
        v[0]=(X-X/d)/1.1
        v[1]=(Y-Y/d)/1.1         
        v[2]=(Z-Z/d)/1.1
      }
    })
  }
  mind = 6e6
  B.map((v,i)=>{
    X1 = v[0]
    Y1 = v[1]
    Z1 = v[2]
    B.map((q,j)=>{
      X2 = q[0]
      Y2 = q[1]
      Z2 = q[2]
      if(i!=j){
        d = Math.hypot(a=X1-X2, b=Y1-Y2, e=Z1-Z2)
        if(d<mind) mind = d
      }
    })
  })
  a = []
  B.map((v,i)=>{
    X1 = v[0]
    Y1 = v[1]
    Z1 = v[2]
    B.map((q,j)=>{
      X2 = q[0]
      Y2 = q[1]
      Z2 = q[2]
      if(i!=j){
        d = Math.hypot(X1-X2, Y1-Y2, Z1-Z2)
        if(d<mind*2){
          if(!a.filter(q=>q[0]==X2&&q[1]==Y2&&q[2]==Z2&&q[3]==X1&&q[4]==Y1&&q[5]==Z1).length) a.push([X1*size,Y1*size,Z1*size,X2*size,Y2*size,Z2*size])
        }
      }
    })
  })
  B.map(v=>{
    v[0]*=size/1.3333
    v[1]*=size/1.3333
    v[2]*=size/1.3333
    v[0]+=mx
    v[1]+=my
    v[2]+=mz
  })
  return [mx, my, mz, size, B, a]
}

const Cylinder = (size = 1, subs = 0, rw, cl, sphereize = 0, flipNormals=false, shapeType='cylinder') => {
  var ret = []
  var X1,Y1,Z1, X2,Y2,Z2, X3,Y3,Z3, X4,Y4,Z4
  var TX1,TY1, TX2,TY2, TX3,TY3, TX4,TY4
  var p
  var texCoords = []
  for(var j = 0; j < rw; j++){
    var j2 = j//-.5
    var s = .5
    for(var i = 0; i < cl; i++){
      X1 = S(p=Math.PI*2/cl*i)*s
      Y1 = -.5 + 1/rw*j2
      Z1 = C(p=Math.PI*2/cl*i)*s
      X2 = S(p=Math.PI*2/cl*(i+1))*s
      Y2 = -.5 + 1/rw*j2
      Z2 = C(p=Math.PI*2/cl*(i+1))*s
      X3 = S(p=Math.PI*2/cl*(i+1))*s
      Y3 = -.5 + 1/rw*(j2+1)
      Z3 = C(p=Math.PI*2/cl*(i+1))*s
      X4 = S(p=Math.PI*2/cl*i)*s
      Y4 = -.5 + 1/rw*(j2+1)
      Z4 = C(p=Math.PI*2/cl*i)*s
      
      var p1 = Math.atan2(X1,Z1)
      var p2 = Math.atan2(X2,Z2)
      var p3 = Math.atan2(X3,Z3)
      var p4 = Math.atan2(X4,Z4)
      
      if(Math.abs(p1-p2) > Math.PI){
        p1 -= Math.PI*2
        p4 -= Math.PI*2
      }
      
      TX1 = (p1+Math.PI) / Math.PI / 2
      TY1 = Y1 + .5
      TX2 = (p2+Math.PI) / Math.PI / 2
      TY2 = Y2 + .5
      TX3 = (p3+Math.PI) / Math.PI / 2
      TY3 = Y3 + .5
      TX4 = (p4+Math.PI) / Math.PI / 2
      TY4 = Y4 + .5
      
      ret.push([[X1,Y1,Z1], [X2,Y2,Z2], [X3,Y3,Z3], [X4,Y4,Z4]])
      texCoords.push([[TX1,TY1], [TX2,TY2], [TX3,TY3], [TX4,TY4]])
    }
  }
  return GeometryFromRaw(ret, texCoords, 1, subs,
                         sphereize, flipNormals, true, shapeType)
}

const Sphere = async (size = 1, subs = 0, sphereize = 0, flipNormals=false, shapeType='torus', rw, cl) => {
  var ret = [], X1, Y1, Z1, X2, Y2, Z2, X3, Y3, Z3, X4, Y4, Z4
  var TX1, TY1, TZ1, TX2, TY2, TZ2, TX3, TY3, TZ3, TX4, TY4, TZ4
  var p, q, d, texCoords = []
  for(var i = 0; i<cl; i++){
    for(var j = 0; j<rw; j++){
      X1 = S(p=Math.PI*2/cl*i) * S(q=Math.PI/rw*j) * size
      Y1 = C(q) * size
      Z1 = C(p) * S(q) * size
      X2 = S(p=Math.PI*2/cl*(i+1)) * S(q=Math.PI/rw*j) * size
      Y2 = C(q) * size
      Z2 = C(p) * S(q) * size
      X3 = S(p=Math.PI*2/cl*(i+1)) * S(q=Math.PI/rw*(j+1)) * size
      Y3 = C(q) * size
      Z3 = C(p) * S(q) * size
      X4 = S(p=Math.PI*2/cl*i) * S(q=Math.PI/rw*(j+1)) * size
      Y4 = C(q) * size
      Z4 = C(p) * S(q) * size
      ret.push([[X1,Y1,Z1], [X4,Y4,Z4], [X3,Y3,Z3], [X2,Y2,Z2]])
      texCoords.push([[0,0], [0,0], [0,0], [0,0]])
    }
  }
  return GeometryFromRaw(ret, texCoords, size, subs,
                         sphereize, flipNormals, true, shapeType)
}

const Torus = async (size = 1, subs = 0, sphereize = 0, flipNormals=false, shapeType='torus', rw, cl) => {
  var ret = []
  var X, Y, Z
  var X1,Y1,Z1, X2,Y2,Z2, X3,Y3,Z3, X4,Y4,Z4
  var TX1,TY1, TX2,TY2, TX3,TY3, TX4,TY4
  var p, d
  var texCoords = []
  var rw_ = rw * 4
  var rad1 = 1 / 6
  var rad2 = 2 / 6
  for(var j = 0; j < rw_; j++){
    var j2 = j+.5
    for(var i = 0; i < cl; i++){

      X = S(p=Math.PI*2/cl*(i-1)) * rad1 + rad2
      Y = C(p) * rad1
      Z = 0
      p = Math.atan2(X, Z) + Math.PI*2/rw_ * j2 + Math.PI/2
      d = Math.hypot(X, Z)
      X1 = S(p) * d
      Y1 = Y
      Z1 = C(p) * d

      X = S(p=Math.PI*2/cl*i) * rad1 + rad2
      Y = C(p) * rad1
      p = Math.atan2(X, Z) + Math.PI*2/rw_ * j2 + Math.PI/2
      d = Math.hypot(X, Z)
      X2 = S(p) * d
      Y2 = Y
      Z2 = C(p) * d

      X = S(p=Math.PI*2/cl*i) * rad1 + rad2
      Y = C(p) * rad1
      p = Math.atan2(X, Z) + Math.PI*2/rw_ * (j2+1) + Math.PI/2
      d = Math.hypot(X, Z)
      X3 = S(p) * d
      Y3 = Y
      Z3 = C(p) * d

      X = S(p=Math.PI*2/cl*(i-1)) * rad1 + rad2
      Y = C(p) * rad1
      p = Math.atan2(X, Z) + Math.PI*2/rw_ * (j2+1) + Math.PI/2
      d = Math.hypot(X, Z)
      X4 = S(p) * d
      Y4 = Y
      Z4 = C(p) * d

      var p1 = Math.atan2(X1,Z1)
      var p2 = Math.atan2(X2,Z2)
      var p3 = Math.atan2(X3,Z3)
      var p4 = Math.atan2(X4,Z4)
      
      if(Math.abs(p1-p3) > Math.PI){
        p3 += Math.PI*2
        p4 += Math.PI*2
      }
      
      TX1 = (p1+Math.PI) / Math.PI / 2
      TY1 = Y1 + .5
      TX2 = (p2+Math.PI) / Math.PI / 2
      TY2 = Y2 + .5
      TX3 = (p3+Math.PI) / Math.PI / 2
      TY3 = Y3 + .5
      TX4 = (p4+Math.PI) / Math.PI / 2
      TY4 = Y4 + .5
      
      ret.push([[X1,Y1,Z1], [X4,Y4,Z4], [X3,Y3,Z3], [X2,Y2,Z2]])
      texCoords.push([[TX1,TY1], [TX2,TY2], [TX3,TY3], [TX4,TY4]])
    }
  }
  return GeometryFromRaw(ret, texCoords, size, subs,
                         sphereize, flipNormals, true, shapeType)
}

const TorusKnot = async (size = 1, subs = 0, rw, cl, sphereize = 0, flipNormals=false, shapeType='torus knot') => {
  var ret = []
  var a = []
  var X, Y, Z, a, d, p, q, b, p2
  
  a = []
  b = []
  cl *= 4
  rw *= 2
  var ls = 1/3
  for(var j=0; j<cl*2; j++) for(var i = 0; i < rw+1; i++){
    X = 1 + S(p = Math.PI*2/rw*i)/4 + S(q=Math.PI*2*1.5/cl*j) * ls
    Y = C(p)/4
    Z = 0

    p2 = Math.atan2(Y, Z) + S(q)
    d = Math.hypot(Y, Z)
    Y = S(p2) * d + C(q) * ls * 2
    Z = C(p2) * d
    
    
    p = Math.atan2(X, Z) + Math.PI * 2 / cl * j
    d = Math.hypot(X, Z)
    X = S(p) * d
    Z = C(p) * d
    a.push([X, Y, Z])

    X = 1 + S(p = Math.PI*2/rw*i)/4 + S(q=Math.PI*2*1.5/cl*(j+1)) * ls
    Y = C(p)/4
    Z = 0

    p2 = Math.atan2(Y, Z) + S(q)
    d = Math.hypot(Y, Z)
    Y = S(p2) * d + C(q) * ls * 2
    Z = C(p2) * d
    

    p = Math.atan2(X, Z) + Math.PI * 2 / cl * (j + 1)
    d = Math.hypot(X, Z)
    X = S(p) * d
    Z = C(p) * d
    b.push([X, Y, Z])
  }
  
  a.forEach((v, i) => {
    if(i%(rw+1)!=rw){
      var l = (i+1)%a.length
      var X1 = a[i][0] * size / 3.2
      var Y1 = a[i][1] * size / 3.2
      var Z1 = a[i][2] * size / 3.2
      var X2 = b[i][0] * size / 3.2
      var Y2 = b[i][1] * size / 3.2
      var Z2 = b[i][2] * size / 3.2
      var X3 = b[l][0] * size / 3.2
      var Y3 = b[l][1] * size / 3.2
      var Z3 = b[l][2] * size / 3.2
      var X4 = a[l][0] * size / 3.2
      var Y4 = a[l][1] * size / 3.2
      var Z4 = a[l][2] * size / 3.2
      ret.push([
        [X1,Y1,Z1],
        [X2,Y2,Z2],
        [X3,Y3,Z3],
        [X4,Y4,Z4],
      ])
    }
  })

  var e = ret, tx, ty
  var texCoords = []
  for(i = 0; i < e.length; i++){
    a = []
    for(var k = e[i].length; k--;){
      switch(k) {
        case 0: tx=0, ty=0; break
        case 1: tx=1, ty=0; break
        case 2: tx=1, ty=1; break
        case 3: tx=0, ty=.5; break
        case 4: tx=0, ty=1; break
      }
      a.push([tx, ty])
    }
    texCoords.push(a)
  }

  return GeometryFromRaw(ret, texCoords, 1, subs,
                         sphereize, flipNormals, true, shapeType)
}



const Tetrahedron = async (size = 1, subs = 0, sphereize = 0, flipNormals=false, shapeType='tetrahedron') => {
  var X, Y, Z, p, tx, ty, ax, ay, az
  var f, i, j, l, a, b, ct, sz = 1
  var geometry = []
  var ret = []
  a = []
  let h = sz/1.4142/1.75
  for(i=0;i<3;i++){
    X = S(p=Math.PI*2/3*i) * sz/1.75
    Y = C(p) * sz/1.75
    Z = h
    a.push([X,Y,Z])
  }
  ret.push(a)
  for(j=3;j--;){
    a = []
    X = 0
    Y = 0
    Z = -h
    a.push([X,Y,Z])
    X = S(p=Math.PI*2/3*j) * sz/1.75
    Y = C(p) * sz/1.75
    Z = h
    a.push([X,Y,Z])
    X = S(p=Math.PI*2/3*(j-1)) * sz/1.75
    Y = C(p) * sz/1.75
    Z = h
    a.push([X,Y,Z])
    ret.push(a)
  }
  ax=ay=az=ct=0
  ret.map(v=>{
    v.map(q=>{
      ax+=q[0]
      ay+=q[1]
      az+=q[2]
      ct++
    })
  })
  ax/=ct
  ay/=ct
  az/=ct
  ret.map(v=>{
    v.map(q=>{
      q[0]-=ax
      q[1]-=ay
      q[2]-=az
    })
  })

  var e = ret
  var texCoords = []
  for(i = 0; i < e.length; i++){
    a = []
    for(var k = e[i].length; k--;){
      switch(k) {
        case 0: tx=0, ty=0; break
        case 1: tx=1, ty=0; break
        case 2: tx=1, ty=1; break
        case 3: tx=0, ty=.5; break
        case 4: tx=0, ty=1; break
      }
      a.push([tx, ty])
    }
    texCoords.push(a)
  }
  
  return GeometryFromRaw(e, texCoords, 1, subs,
                         sphereize, flipNormals, false, shapeType)
}

const Octahedron = async (size = 1, subs = 0, sphereize = 0, flipNormals=false, shapeType='octahedron') => {
  var X, Y, Z, p, tx, ty
  var f, i, j, l, a, b, sz = 1
  var geometry = []
  var ret = []
  let h = sz/2
  for(j=8;j--;){
    a = []
    X = 0
    Y = 0
    if(j<4){
      Z = h
      a.push([X,Y,Z])
      X = S(p=Math.PI*2/4*j) * sz/2
      Y = C(p) * sz/2
      Z = 0
      a.push([X,Y,Z])
      X = S(p=Math.PI*2/4*(j+1)) * sz/2
      Y = C(p) * sz/2
    }else{
      Z = -h
      a.push([X,Y,Z])
      X = S(p=Math.PI*2/4*j) * sz/2
      Y = C(p) * sz/2
      Z = 0
      a.push([X,Y,Z])
      X = S(p=Math.PI*2/4*(j-1)) * sz/2
      Y = C(p) * sz/2
    }
    Z = 0
    a.push([X,Y,Z])
    ret.push(a)
  }
  
  var e = ret
  var texCoords = []
  for(i = 0; i < e.length; i++){
    a = []
    for(var k = e[i].length; k--;){
      switch(k) {
        case 0: tx=0, ty=0; break
        case 1: tx=1, ty=0; break
        case 2: tx=1, ty=1; break
        case 3: tx=0, ty=.5; break
        case 4: tx=0, ty=1; break
      }
      a.push([tx, ty])
    }
    texCoords.push(a)
  }
  
  return GeometryFromRaw(e, texCoords, 1, subs,
                         sphereize, flipNormals, false, shapeType)
}

    
const Icosahedron = async (size = 1, subs = 0, sphereize = 0, flipNormals=false, shapeType='icosahedron') => {
  var i, X, Y, Z, d1, b, p, r, tx, ty
  var out, f, j, l, phi, a, cp
  var idx1a, idx2a, idx3a
  var idx1b, idx2b, idx3b
  var geometry = []
  var ret = []

  let B = [
    [[0,3],[1,0],[2,2]],   // 0
    [[1,3],[1,0],[0,3]],   // 1
    [[0,3],[2,3],[1,3]],   // 2
    [[0,2],[2,1],[1,0]],   // 3
    [[1,0],[1,3],[0,2]],   // 4
    [[0,2],[1,3],[2,0]],   // 5
    [[0,3],[2,2],[0,0]],   // 6
    [[2,1],[2,2],[1,0]],   // 7
    [[1,1],[2,2],[2,1]],   // 8
    [[0,0],[2,2],[1,1]],   // 9
    [[1,1],[2,1],[0,1]],   // 10
    [[0,1],[2,1],[0,2]],   // 11
    [[2,3],[1,2],[2,0]],   // 12
    [[2,3],[0,3],[0,0]],   // 13
    [[2,3],[2,0],[1,3]],   // 14
    [[2,3],[0,0],[1,2]],   // 15
    [[0,1],[2,0],[1,2]],   // 16
    [[1,1],[1,2],[0,0]],   // 17
    [[0,1],[1,2],[1,1]],   // 18
    [[0,2],[2,0],[0,1]],   // 19
  ]
  phi = .5+5**.5/2  //p[l]/p[l-1]
  a = [
    [-phi,-1,0],
    [phi,-1,0],
    [phi,1,0],
    [-phi,1,0],
  ]
  for(j=3;j--;ret.push(b))for(b=[],i=4;i--;) b.push([a[i][j],a[i][(j+1)%3],a[i][(j+2)%3]])
  ret.map(v=>{
    v.map(q=>{
      q[0]*=1/2.25 * size * .7
      q[1]*=1/2.25 * size * .7
      q[2]*=1/2.25 * size * .7
    })
  })
  cp = JSON.parse(JSON.stringify(ret))
  out=[]
  a = []
  B.map((v, i) => {
    idx1a = v[0][0]
    idx2a = v[1][0]
    idx3a = v[2][0]
    idx1b = v[0][1]
    idx2b = v[1][1]
    idx3b = v[2][1]
    a.push([cp[idx3a][idx3b],cp[idx2a][idx2b],cp[idx1a][idx1b]])
  })
  out.push( ...a)

  var e = out
  var texCoords = []
  for(i = 0; i < e.length; i++){
    a = []
    for(var k = e[i].length; k--;){
      switch(k) {
        case 0: tx=0, ty=0; break
        case 1: tx=1, ty=0; break
        case 2: tx=1, ty=1; break
        case 3: tx=0, ty=.5; break
        case 4: tx=0, ty=1; break
      }
      a.push([tx, ty])
    }
    texCoords.push(a)
  }
  
  return GeometryFromRaw(e, texCoords, 1, subs,
                         sphereize, flipNormals, false, shapeType)
}

const Dodecahedron = async (size = 1, subs = 0, sphereize = 0, flipNormals=false, shapeType='dodecahedron') => {
  var i, X, Y, Z, d1, b, p, r, tx, ty, f, i, j, l
  var ret = []
  var a = []
  let mind = -6e6
  for(i=5;i--;){
    X=S(p=Math.PI*2/5*i + Math.PI/5)
    Y=C(p)
    Z=0
    if(Y>mind) mind=Y
    a.push([X,Y,Z])
  }
  a=a.map(v=>{
    X = v[0]
    Y = v[1]-=mind
    Z = v[2]
    return R(X, Y, Z, {x:0, y:0, z:0,
                       roll:  0,
                       pitch: .553573,
                       yaw:   0})
  })
  b = structuredClone(a)
  b.map(v=>{
    var p = Math.atan2(v[0], v[1]) + Math.PI
    var d = Math.hypot(v[0], v[1])
    v[0] = S(p) * d
    v[1] = C(p) * d
  })
  ret.push(a, b)
  mind = -6e6
  ret.map(v=>{
    v.map(q=>{
      X = q[0]
      Y = q[1]
      Z = q[2]
      if(Z>mind)mind = Z
    })
  })
  d1=Math.hypot(ret[0][0][0]-ret[0][1][0],ret[0][0][1]-ret[0][1][1],ret[0][0][2]-ret[0][1][2])
  ret.map(v=>{
    v.map(q=>{
      q[2]-=mind+d1/2
    })
  })
  b = structuredClone(ret)
  b.map(v=>{
    v.map(q=>{
      var p = Math.atan2(q[0], q[2]) + Math.PI
      var d = Math.hypot(q[0], q[2])
      q[0] = S(p) * d
      q[2] = C(p) * d
    })
  })
  ret.push(...b)
  b = structuredClone(ret)
  b.map(v=>{
    v.map(q=>{
      X = q[0]
      Y = q[1]
      Z = q[2]
      r = R_ypr(X, Y, Z, {x:0, y:0, z:0,
                         roll:  0,
                         pitch: Math.PI/2,
                         yaw:   Math.PI/2})
      
      q[0] = r[0]
      q[1] = r[1]
      q[2] = r[2]
    })
  })
  e = structuredClone(ret)
  e.map(v=>{
    v.map(q=>{
      X = q[0]
      Y = q[1]
      Z = q[2]
      r = R_ypr(X, Y, Z, {x:0, y:0, z:0,
                         roll:  Math.PI/2,
                         pitch: 0,
                         yaw:   Math.PI/2})
      
      q[0] = r[0]
      q[1] = r[1]
      q[2] = r[2]
    })
  })
  ret.push(...b, ...e)
  
  var e = ret.map((v, i) => {
    return v.map((q, j) => {
      var l = j //v.length - j - 1
      return [v[l][0], v[l][1], v[l][2]]
    })
  })
  var texCoords = []
  for(i = 0; i < e.length; i++){
    a = []
    for(var k = e[i].length; k--;){
      switch(k) {
        case 0: tx=0, ty=0; break
        case 1: tx=1, ty=0; break
        case 2: tx=1, ty=1; break
        case 3: tx=0, ty=.5; break
        case 4: tx=0, ty=1; break
      }
      a.push([tx, ty])
    }
    texCoords.push(a)
  }
  
  return GeometryFromRaw(e, texCoords, size / Math.max(1, (2 - sphereize))/1.5, subs,
                         sphereize, flipNormals, false, shapeType)
}




const Cube = (size = 1, subs = 0, sphereize = 0, flipNormals=false, shapeType='cube') => {
  var p, pi=Math.PI, a, b, l, i, j, k, tx, ty, X, Y, Z
  var position, texCoord
  var geometry = []
  var e = [], f
  for(i=6; i--; e.push(b))for(b=[], j=4;j--;) {
    if(i<3){
      b.push([(a=[S(p=pi*2/4*j+pi/4), C(p), 2**.5/2])[(i+0)%3]*(l=2**.5/2),a[(i+1)%3]*l,a[(i+2)%3]*l])
    }else{
      b.push([(a=[S(p=pi*2/4*j+pi/4), C(p), 2**.5/2])[(i+2)%3]*(l=-(2**.5/2)),a[(i+1)%3]*l,a[(i+0)%3]*l])
    }
  }
  
  var texCoords = []
  for(i = 0; i < e.length; i++){
    a = []
    for(var k = e[i].length; k--;){
      switch(k) {
        case 0: tx=0, ty=0; break
        case 1: tx=1, ty=0; break
        case 2: tx=1, ty=1; break
        case 3: tx=0, ty=1; break
      }
      a.push([tx, ty])
    }
    texCoords.push(a)
  }
  
  let ret = GeometryFromRaw(e, texCoords, size, subs,
                         sphereize, flipNormals, true, shapeType)
                         
  return ret
}

const Rectangle = async (size = 1, subs = 0, sphereize = 0, flipNormals=false, shapeType='rectangle') => {
  var p, pi=Math.PI, a, b, l, i, j, k, tx, ty, X, Y, Z
  var position, texCoord
  var geometry = []
  var e = []

  e = [[
        [-1, -1, 0],
        [1, -1, 0],
        [1, 1, 0],
        [-1, 1, 0],
      ]]
  var texCoords = [[
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ]]
  
  
  var ret = GeometryFromRaw(e, texCoords, size / 1.5,
       Math.max(shapeType == 'sprite' ? 0 : 2, subs),
             shapeType == 'sprite' || shapeType == 'point light' ? 0 : sphereize, flipNormals, true, shapeType)
             
  return ret
}

const GetGlyphLuminosities = async renderer => {
  await Renderer({
    attachToBody: false,
    width: 85,
    height: 85,
    context:{
      mode: '2d',
      options:{
        willReadFrequently: true,
      },
    }
  }).then(scratchCanvas => {
    var glyphPairs = []
    var fs
    var c = scratchCanvas.c
    var ctx = scratchCanvas.ctx

    ctx.font = (fs=64) + 'px courier new'
    ctx.textAlign = 'left'
    var minc = 6e6, maxc = -6e6
    for(var i = 33; i < 127; i++){
      switch(i){
        case 35: // #
        case 96: // `
        break
        default:
          ctx.fillStyle = '#000'
          ctx.fillRect(0, 0, c.width, c.height)
          ctx.fillStyle = '#fff'
          var chr = String.fromCharCode(i)
          ctx.fillText(chr, 5, fs)
          var data = ctx.getImageData(0,0,c.width,c.height)
          var ct = 0
          var cumlum = 0
          for(var j = 0; j < data.data.length; j+=4){
            var red   = data.data[j+0]
            var green = data.data[j+1]
            var blue  = data.data[j+2]
            //var alpha = data.data[j+3]
            
            var lum = (red + green + blue) / 3 / 256
            cumlum += lum >= .5 ? 1 : 0
            ct++
          }
          cumlum /= ct
          if(cumlum < minc) minc = cumlum
          if(cumlum > maxc) maxc = cumlum
          glyphPairs.push({
            chr, cumlum
          })
        break
      }
    }
    var range = maxc - minc
    glyphPairs.map(v => {
      v.cumlum -= minc
      v.cumlum /= range
    })
    glyphPairs.sort((a, b) => a.cumlum - b.cumlum)
    //ctx.strokeStyle = '#f00'
    //ctx.strokeRect(0,0,c.width-1,c.height-1)
    renderer.glyphLuminosities = glyphPairs
    renderer.glyphScratchCanvas = scratchCanvas
  })
}

const SceneToASCII = (renderer, options = {}) => {
  if(typeof renderer.glyphLuminosities == 'undefined'){
    GetGlyphLuminosities(renderer)
  }
  if(typeof renderer.glyphScratchCanvas == 'undefined') return

  var overlay = Overlay
  var octx = overlay.ctx
  
  // defaults
  var fontSize = 10
  var monochrome = false
  var outputToConsole = false
  var outputToConsoleOnce = false
  var colorizeOutput = false
  var monochromeColor = 0x00ff44
  var backColor = '#000000'
  var opaqueBackground = true
  if(typeof renderer?.hasOutputtedASCII == 'undefined'){
    renderer.hasOutputtedASCII = false
  }
  
  Object.keys(options).forEach(key => {
    switch(key.toLowerCase()){
      case 'monochrome'          : monochrome = !!options[key]; break
      case 'outputtoconsole'     : outputToConsole = !!options[key]; break
      case 'outputtoconsoleonce' : outputToConsoleOnce = !!options[key]; break
      case 'colorizeoutput'      : colorizeOutput = !!options[key]; break
      case 'monochromecolor'     : monochromeColor = options[key]; break
      case 'fontsize'            : fontSize = options[key]; break
      case 'backcolor'           : backColor = '#'+((+options[key]).toString(16)); break
      case 'opaquebackground'    : opaqueBackground = options[key]; break
    }
  })
  
  if(backColor.length < 7){
    var baseNum = backColor.split('')
    baseNum.shift()
    var tchr = ''
    baseNum.forEach(v=>tchr+=v)
    baseNum = tchr
    for(var i = 0; i < 7-backColor.length; i++) baseNum = '0' + baseNum
    backColor = '#' + baseNum
  }
  
  var c = renderer.glyphScratchCanvas.c
  var ctx = renderer.glyphScratchCanvas.ctx
  var res = .1 / ((fontSize**.45)/2.5)
  c.width = (overlay.c.width  * res) | 0
  c.height= (overlay.c.height * res) | 0
  
  var fs = overlay.c.height / (overlay.c.height / c.height) / 16 * (overlay.c.width < 1e3 ? 1 : 2) / 10 * fontSize
  
  if(opaqueBackground){
    octx.fillStyle = backColor
    octx.fillRect(0,0,overlay.c.width, overlay.c.height)
  }else{
    octx.clearRect(0,0,overlay.c.width, overlay.c.height)
  }
  
  octx.font = fs + 'px courier new'
  
  ctx.drawImage(renderer.c, 0, 0, c.width, c.height)
  
  var data = ctx.getImageData(0,0,c.width,c.height)
  
  if(monochrome){
    var ar = RGBFromHex(monochromeColor)
    var mcred   = ar[0] * 256
    var mcgreen = ar[1] * 256
    var mcblue  = ar[2] * 256
  }
  
  var output = ''
  var spchar = ' '
  var colorizedOutput = ''
  var line = ''
  var colorizedLine = ''
  var maxmargin = 6e6
  var headTrimmed = false
  var tailTrimmed = false
  for(var j = 0; j < data.data.length; j+=4){
    var red   = data.data[j+0]
    var green = data.data[j+1]
    var blue  = data.data[j+2]
    //var alpha = data.data[j+3]
    
    var lum = (red + green + blue) / 3 / 256
    
    if(lum > .025){
      var l = j / 4
      var x = l % c.width
      var y = l / c.width | 0
      
      var nearestMatch = 6e6
      var tidx = -1
      renderer.glyphLuminosities.forEach((v, i) => {
        var diff = Math.abs(v.cumlum - lum)
        if(diff < nearestMatch){
          nearestMatch = diff
          tidx = i
        }
      })
      octx.fillStyle = monochrome ? `rgb(${64 + lum*mcred *.75}, ${64 + lum*mcgreen*.75}, ${64 + lum*mcblue*.75})` : `rgb(${64+red*.75}, ${64+green*.75}, ${64+blue*.75})`
      var chr = renderer.glyphLuminosities[tidx].chr
      octx.fillText(chr, x/c.width*overlay.c.width / 1,
                         y/c.height*overlay.c.height / 1 + fs/1.5)
      line   += chr + chr
      
      if(colorizeOutput){
        var fg, bg
        var hsv = monochrome ? HSVFromRGB(mcred, mcgreen, mcblue) : HSVFromRGB(red, green, blue)
        var txtLum = hsv[2] ** .6 - hsv[1] / 2.6 //(hsv[1] + hsv[2]) / 2
        if(txtLum >= .25 && txtLum < .75){
          hsv[0]*=1.06
          hsv[0]-=3
          while(hsv[0]<0)hsv[0]+=+360
          hsv[0] =(+hsv[0]) % 360
          switch((hsv[0]/360*7) | 0){
            case 6: fg = txtLum >= .5 ? '04' : '05'; break
            case 0: fg = txtLum >= .5 ? '07' : '07'; break
            case 1: fg = txtLum >= .5 ? '08' : '07'; break
            case 2: fg = txtLum >= .5 ? '09' : '03'; break
            case 3: fg = txtLum >= .5 ? '11' : '10'; break
            case 4: fg = txtLum >= .5 ? '12' : '02'; break
            case 5: fg = txtLum >= .5 ? '13' : '06'; break
            break
          }
        }else{
          fg = txtLum < .25 ? (txtLum < .125 ? 1 : 14) : (txtLum > .8625 ? 0 : 15)
        }
        colorizedLine += String.fromCharCode(3) + fg + chr + chr
        //colorizedLine += chr + chr
      }
    }else{
      line   += spchar.repeat(2)
      colorizedLine += spchar.repeat(2)
      
    }
    if(!((j/4+1) % c.width)){
      var lmargin = -1
      line.split('').forEach((v, ct) => { if(lmargin == -1 && v != spchar) lmargin = ct })
      if(lmargin != -1 && lmargin < maxmargin) maxmargin = lmargin
      if(!headTrimmed){
        if(line.split('').filter(v=>v==spchar).length != line.length) {
          output += line + "\n"
          colorizedOutput += colorizedLine + "\n"
          headTrimmed = true
        }
      }else{
        output += line + "\n"
        colorizedOutput += colorizedLine + "\n"
      }        
      line = ''
      colorizedLine = ''
    }
  }
  if(output.length){
    var ret = ''
    var ar = (colorizeOutput ? colorizedOutput : output).split("\n")
    for(var i = ar.length; i--;) {
      if(!tailTrimmed){
        if(ar[i].split(spchar).length != ar[i].length+1){
          ret = ar[i]
          tailTrimmed = true
        }
      }else{
        ret = ar[i] + "\n" + ret
      }
    }
    
    var finalOut = ret.split("\n").map(v=>{
      return v.substr(maxmargin).trimRight()
    }).join("\n").replaceAll('%%','%%%%')
    
    if(outputToConsole || (outputToConsoleOnce && !renderer.hasOutputtedASCII)) {
      renderer.hasOutputtedASCII = true
      console.log(finalOut)
    }
    return finalOut
  }
}
  
const IsPowerOf2 = (v, d=0) => {
  if(d>300) return false
  if(v==2) return true
  return IsPowerOf2(v/2, d+1)
}

const PointInPoly3D = (X1, Y1, Z1, X2, Y2, Z2, facet, autoFlipNormals=false) => {
  let X_, Y_, Z_, d, m, l_,K,J,L,p
  let I_=(A,B,M,D,E,F,G,H)=>(K=((G-E)*(B-F)-(H-F)*(A-E))/(J=(H-F)*(M-A)-(G-E)*(D-B)))>=0&&K<=1&&(L=((M-A)*(B-F)-(D-B)*(A-E))/J)>=0&&L<=1?[A+K*(M-A),B+K*(D-B)]:0
  let Q_= () => [c.width/2+X_/Z_*700, c.height/2+Y_/Z_*700]
  let R_ = (Rl,Pt,Yw,m)=>{
    let M=Math, A=M.atan2, H=M.hypot
    X_ = S(p=A(X_,Y_)+Rl) * (d=H(X_,Y_))
    Y_ = C(p) * d
    X_ = S(p=A(X_,Z_)+Yw) * (d=H(X_,Z_))
    Z_ = C(p)*d
    Y_ = S(p=A(Y_,Z_)+Pt) * (d=H(Y_,Z_))
    Z_ = C(p)*d
    if(m){ X_+=oX,Y_+=oY,Z_+=oZ }
  }
  let rotSwitch = m =>{
    switch(m){
      case 0: R_(0,0,Math.PI/2); break
      case 1: R_(0,Math.PI/2,0); break
      case 2: R_(Math.PI/2,0,Math.PI/2); break
    }        
  }
  let ax = 0, ay = 0, az = 0
  facet.map(q_=>{ ax += q_[0], ay += q_[1], az += q_[2] })
  ax /= facet.length, ay /= facet.length, az /= facet.length
  let b1 = facet[2][0]-facet[1][0], b2 = facet[2][1]-facet[1][1], b3 = facet[2][2]-facet[1][2]
  let c1 = facet[1][0]-facet[0][0], c2 = facet[1][1]-facet[0][1], c3 = facet[1][2]-facet[0][2]
  let crs = [b2*c3-b3*c2,b3*c1-b1*c3,b1*c2-b2*c1]
  d = Math.hypot(...crs)+.001
  let nls = 1 //normal line length
  crs = crs.map(q=>q/d*nls)
  let X1_ = ax, Y1_ = ay, Z1_ = az
  let flip = 1
  if(autoFlipNormals){
    let d1_ = Math.hypot(X1_-X1,Y1_-Y1,Z1_-Z1)
    let d2_ = Math.hypot(X1-(ax + crs[0]/99),Y1-(ay + crs[1]/99),Z1-(az + crs[2]/99))
    flip = d2_>d1_?-1:1
  }
  let X2_ = ax + (crs[0]*=flip), Y2_ = ay + (crs[1]*=flip), Z2_ = az + (crs[2]*=flip)

  let p1_ = Math.atan2(X2_-X1_,Z2_-Z1_)
  let p2_ = -(Math.acos((Y2_-Y1_)/(Math.hypot(X2_-X1_,Y2_-Y1_,Z2_-Z1_)+.001))+Math.PI/2)
  let isc = false, iscs = [false,false,false]
  X_ = X1, Y_ = Y1, Z_ = Z1
  R_(0,-p2_,-p1_)
  let rx_ = X_, ry_ = Y_, rz_ = Z_
  for(let m=3;m--;){
    if(isc === false){
      X_ = rx_, Y_ = ry_, Z_ = rz_
      rotSwitch(m)
      X1_ = X_, Y1_ = Y_, Z1_ = Z_ = 5, X_ = X2, Y_ = Y2, Z_ = Z2
      R_(0,-p2_,-p1_)
      rotSwitch(m)
      X2_ = X_, Y2_ = Y_, Z2_ = Z_
      facet.map((q_,j_)=>{
        if(isc === false){
          let l = j_
          X_ = facet[l][0], Y_ = facet[l][1], Z_ = facet[l][2]
          R_(0,-p2_,-p1_)
          rotSwitch(m)
          let X3_=X_, Y3_=Y_, Z3_=Z_
          l = (j_+1)%facet.length
          X_ = facet[l][0], Y_ = facet[l][1], Z_ = facet[l][2]
          R_(0,-p2_,-p1_)
          rotSwitch(m)
          let X4_ = X_, Y4_ = Y_, Z4_ = Z_
          if(l_=I_(X1_,Y1_,X2_,Y2_,X3_,Y3_,X4_,Y4_)) iscs[m] = l_
        }
      })
    }
  }
  if(iscs.filter(v=>v!==false).length==3){
    let iscx = iscs[1][0], iscy = iscs[0][1], iscz = iscs[0][0]
    let pointInPoly = true
    ax=0, ay=0, az=0
    facet.map((q_, j_)=>{ ax+=q_[0], ay+=q_[1], az+=q_[2] })
    ax/=facet.length, ay/=facet.length, az/=facet.length
    X_ = ax, Y_ = ay, Z_ = az
    R_(0,-p2_,-p1_)
    X1_ = X_, Y1_ = Y_, Z1_ = Z_
    X2_ = iscx, Y2_ = iscy, Z2_ = iscz
    facet.map((q_,j_)=>{
      if(pointInPoly){
        let l = j_
        X_ = facet[l][0], Y_ = facet[l][1], Z_ = facet[l][2]
        R_(0,-p2_,-p1_)
        let X3_ = X_, Y3_ = Y_, Z3_ = Z_
        l = (j_+1)%facet.length
        X_ = facet[l][0], Y_ = facet[l][1], Z_ = facet[l][2]
        R_(0,-p2_,-p1_)
        let X4_ = X_, Y4_ = Y_, Z4_ = Z_
        if(I_(X1_,Y1_,X2_,Y2_,X3_,Y3_,X4_,Y4_)) pointInPoly = false
      }
    })
    if(pointInPoly){
      X_ = iscx, Y_ = iscy, Z_ = iscz
      R_(0,p2_,0)
      R_(0,0,p1_)
      isc = [[X_,Y_,Z_], [crs[0],crs[1],crs[2]]]
    }
  }
  return isc
}

const CurveTo = async (renderer, geoOptions) => {
  var ret = []
  var oOmitShape = geoOptions.omitShape
  geoOptions.omitShape = true
  geoOptions.geometryData.map(async v => {
    var X1, Y1, Z1, X2, Y2, Z2
    var X3, Y3, Z3, X4, Y4, Z4
    var X1 = v[0][0]
    var Y1 = v[0][1]
    var Z1 = v[0][2]
    var X2 = v[1][0]
    var Y2 = v[1][1]
    var Z2 = v[1][2]
    if(geoOptions.alignment != 'horizontal' &&
        (Math.abs(X2-X1) > Math.abs(Y2-Y1) || geoOptions.alignment == 'vertical')){
      X3 = X1
      Y3 = (Y1 + Y2) / 2
      Z3 = (Z1 + Z2) / 2
      X4 = X2
      Y4 = (Y1 + Y2) / 2
      Z4 = (Z1 + Z2) / 2
    }else{
      X3 = (X1 + X2) / 2
      Y3 = Y1
      Z3 = (Z1 + Z2) / 2
      X4 = (X1 + X2) / 2
      Y4 = Y2
      Z4 = (Z1 + Z2) / 2
    }
    geoOptions.geometryData = [
      [X1,-Y1,Z1],[X3,-Y3,Z3],
      [X4,-Y4,Z4],[X2,-Y2,Z2],
    ]
    await BSpline(renderer, geoOptions).then(res => {
      ret.push(...res.curve)
    })
  })
  if(!oOmitShape){
    var retShape
    geoOptions.shapeType = 'lines'
    geoOptions.geometryData = ret
    LoadGeometry(renderer, geoOptions).then(geometry => {
      retShape = geometry
    })
    ret = retShape
  }
  return ret
}

      
const BSpline = async (renderer, geoOptions) => {
  var mpts = []
  
  // defaults
  var steps = 10
  
  if(typeof geoOptions != 'undefined'){
    Object.keys(geoOptions).forEach((key, idx) =>{
      switch(key.toLowerCase()){
        case 'steps': steps       = Math.floor(geoOptions[key]); break
      }
    })
  }
  var cpts = structuredClone(geoOptions.geometryData)
  var tx, ty, tz
  tx = cpts[0][0] - (cpts[1][0] - cpts[0][0])
  ty = cpts[0][1] - (cpts[1][1] - cpts[0][1])
  tz = cpts[0][2] - (cpts[1][2] - cpts[0][2])
  cpts[0][0] = tx
  cpts[0][1] = ty
  cpts[0][2] = tz
  var l = cpts.length - 1
  tx = cpts[l][0] + (cpts[l][0] - cpts[l-1][0])
  ty = cpts[l][1] + (cpts[l][1] - cpts[l-1][1])
  tz = cpts[l][2] + (cpts[l][2] - cpts[l-1][2])
  cpts[l][0] = tx
  cpts[l][1] = ty
  cpts[l][2] = tz
  cpts.map((v, i) => {
    var x1 = v[0]
    var y1 = v[1]
    var z1 = v[2]
    if(i < cpts.length - 2){
      var j = (i + 1)
      var k = (i + 2)
      var x2 = cpts[j][0]
      var y2 = cpts[j][1]
      var z2 = cpts[j][2]
      var x3 = cpts[k][0]
      var y3 = cpts[k][1]
      var z3 = cpts[k][2]
      var mx1 = (x1 + x2) / 2
      var my1 = (y1 + y2) / 2
      var mz1 = (z1 + z2) / 2
      var mx2 = (x2 + x3) / 2
      var my2 = (y2 + y3) / 2
      var mz2 = (z2 + z3) / 2
      mpts.push([mx1, my1, mz1])
      if(i == cpts.length - 3) mpts.push([mx2, my2, mz2])
      for(var o = 0; o < steps+1; o++){
        var xa = x1 + (x2-x1) / steps * o
        var ya = y1 + (y2-y1) / steps * o
        var za = z1 + (z2-z1) / steps * o
        var xb = x2 + (x3-x2) / steps * o
        var yb = y2 + (y3-y2) / steps * o
        var zb = z2 + (z3-z2) / steps * o
      }
    }
  })
  var curve = []
  cpts.map((v, i) => {
    var x1 = v[0]
    var y1 = v[1]
    var z1 = v[2]
    if(i < cpts.length - 2){
      var j = (i + 1)
      var k = (i + 2)
      var x2 = cpts[j][0]
      var y2 = cpts[j][1]
      var z2 = cpts[j][2]
      var x3 = cpts[k][0]
      var y3 = cpts[k][1]
      var z3 = cpts[k][2]
      var mx1 = (x1 + x2) / 2
      var my1 = (y1 + y2) / 2
      var mz1 = (z1 + z2) / 2
      var mx2 = (x2 + x3) / 2
      var my2 = (y2 + y3) / 2
      var mz2 = (z2 + z3) / 2
      mpts.push([mx1, my1, mz1])
      var ox = mx1, oy = my1, oz = mz1
      for(var o = 0; o < steps+1; o++){
        var xa1 = mx1 + (x2-mx1) / steps * o
        var ya1 = my1 + (y2-my1) / steps * o
        var za1 = mz1 + (z2-mz1) / steps * o
        var xb1 = x2 + (mx2-x2) / steps * o
        var yb1 = y2 + (my2-y2) / steps * o
        var zb1 = z2 + (mz2-z2) / steps * o
        if(o){
          var xa2 = mx1 + (x2-mx1) / steps * (o+1)
          var ya2 = my1 + (y2-my1) / steps * (o+1)
          var za2 = mz1 + (z2-mz1) / steps * (o+1)
          var xb2 = x2 + (mx2-x2) / steps * (o+1)
          var yb2 = y2 + (my2-y2) / steps * (o+1)
          var zb2 = z2 + (mz2-z2) / steps * (o+1)
          var l = Intersects(xa1,ya1,xb1,yb1,xa2,ya2,xb2,yb2)
          if(o < steps){
            if(l){
              curve.push([ox, oy, oz],[...l, 0])
              ox = l[0], oy = l[1], oz = 0
            }else{
              curve.push([ox, oy, oz],[mx2, my2, mz2])
              ox = mx2, oy = my2, oz = mz2
            }
          }
          if(o>=steps){
            curve.push([ox, oy, oz],[mx2, my2, 0])
          }
        }
      }
    }
  })
  if(geoOptions.omitShape){
    return {
      curve,
      midPoints: mpts,
      controlPoints: cpts
    }
  }else{
    var ret
    geoOptions.shapeType = 'lines'
    geoOptions.geometryData = curve
    LoadGeometry(renderer, geoOptions).then(async (geometry) => ret = geometry )
    return {
      curve,
      shape: ret,
      midPoints: mpts,
      controlPoints: cpts,
    }
  }
}


const Glow = (shape, color = 0xffffff,
                    alpha = .25, includeShape = false,
                    glowRadius = 1, resolution = 1,
                    renderTarget) => {
  var boundingOnly = !includeShape
  var x, y, z, q, p, d
  if(typeof renderTarget == 'undefined'){
    renderTarget = shape.renderer
  }
  resolution = Math.max(.01, Math.min(4, resolution))
  var pdist = 8 / (1+ resolution) + 1
  var scale = 5.6666 * (1500/renderTarget.fov)

  if(typeof renderTarget.glowShape == 'undefined'){
    var iTc = 1e3
    var geoOptions = {
      shapeType: 'custom shape',
      geometryData: {
        vertices: Array(iTc*3).fill(1e5),
        //normals: Array(iTc*6).fill(0),
        //normalVecs: Array(iTc*3).fill(0),
        //uvs: Array(iTc*2).fill(0),
      },
    }
    LoadGeometry(renderTarget, geoOptions).then(async (geometry) => {
      renderTarget.glowShape = geometry
    })
  }
  if(typeof renderTarget.glowShape != 'undefined' &&
     typeof renderTarget.glowShape.vertices != 'undefined'){
    var ar = shape.renderer.width/shape.renderer.height
    var rtx = renderTarget.x
    var rty = renderTarget.y
    var rtz = renderTarget.z
    var rtroll = renderTarget.roll
    var rtpitch = renderTarget.pitch
    var rtyaw = renderTarget.yaw
    var bounding = ShowBounding(shape, shape.renderer, false)
    renderTarget.x = 0
    renderTarget.y = 0
    renderTarget.z = 0
    renderTarget.roll = 0
    renderTarget.pitch = 0
    renderTarget.yaw = 0
    if(bounding.length){
      var ct = 0
      for(var i = 0; i < renderTarget.glowShape.vertices.length; i += 3){
        renderTarget.glowShape.vertices[i+0] = 1e5
        renderTarget.glowShape.vertices[i+1] = 1e5
        renderTarget.glowShape.vertices[i+2] = 1e5
      }
      var pointSet = []
      var ax = 0
      var ay = 0
      var az = 0
      do{
        if(ct < bounding.length){
          var x1 = (bounding[ct][0] / shape.renderer.width - .5) * scale
          var y1 = ((1-bounding[ct][1] / shape.renderer.height) - .5) / ar * scale
          var z1 = -1
          var x2 = (bounding[ct+1][0] / shape.renderer.width - .5) * scale
          var y2 = ((1-bounding[ct+1][1] / shape.renderer.height) - .5) / ar * scale
          var z2 = -1
          var d = Math.hypot(x2-x1, y2-y1)
          var l = Math.max(1, Math.min(100, d * pdist))
          for(var i = 0; i < l; i++){
            x = x1 + (x2-x1) / l * i
            y = y1 + (y2-y1) / l * i
            z = z1 + (z2-z1) / l * i
            pointSet.push([x, y, z])
            ax += x
            ay += y
            az += Math.hypot(shape.x-shape.renderer.x,shape.y-shape.renderer.y,shape.z-shape.renderer.z)
          }
        }
        ct++
      }while(ct < bounding.length-1 && ct < 100);
      if(pointSet.length){
        var tcol = HexToRGB(color)
        var rcol = HSVFromRGB(tcol[0]*256|0, tcol[1]*256|0, tcol[2]*256|0)
        ax /= pointSet.length
        ay /= pointSet.length
        az /= pointSet.length
        var tx, ty, tz
        glowRadius = glowRadius * 10 / (1+Math.hypot(shape.x-rtx,shape.y-rty,shape.z-rtz)) 
        resolution *= 16
        var scl = 10
        for(var j = 0; j < resolution; j++){
          var margin = glowRadius / resolution * j / (1+az)
          pointSet.map((v, i) => {
            l = (i+1)%pointSet.length
            p = Math.atan2(pointSet[l][0] - ax, pointSet[l][1] - ay)
            d = Math.hypot(pointSet[l][0] - ax, pointSet[l][1] - ay)
            tx = x = pointSet[l][0] + S(p) * margin
            ty = y = pointSet[l][1] + C(p) * margin
            tz = z = pointSet[l][2]
            renderTarget.glowShape.vertices[i*18+0] = x / scl
            renderTarget.glowShape.vertices[i*18+1] = y / scl
            renderTarget.glowShape.vertices[i*18+2] = z / scl
            x = boundingOnly ? pointSet[l][0] : ax
            y = boundingOnly ? pointSet[l][1] : ay
            z = v[2]
            renderTarget.glowShape.vertices[i*18+3] = x / scl
            renderTarget.glowShape.vertices[i*18+4] = y / scl
            renderTarget.glowShape.vertices[i*18+5] = z / scl
            l = i
            x = boundingOnly ? pointSet[l][0] : ax
            y = boundingOnly ? pointSet[l][1] : ay
            z = v[2]
            renderTarget.glowShape.vertices[i*18+6] = x / scl
            renderTarget.glowShape.vertices[i*18+7] = y / scl
            renderTarget.glowShape.vertices[i*18+8] = z / scl
            renderTarget.glowShape.vertices[i*18+9] = x / scl
            renderTarget.glowShape.vertices[i*18+10] = y / scl
            renderTarget.glowShape.vertices[i*18+11] = z / scl
            p = Math.atan2(pointSet[l][0] - ax, pointSet[l][1] - ay)
            d = Math.hypot(pointSet[l][0] - ax, pointSet[l][1] - ay)
            x = pointSet[l][0] + S(p) * margin
            y = pointSet[l][1] + C(p) * margin
            z = pointSet[l][2]
            renderTarget.glowShape.vertices[i*18+12] = x / scl
            renderTarget.glowShape.vertices[i*18+13] = y / scl
            renderTarget.glowShape.vertices[i*18+14] = z / scl
            renderTarget.glowShape.vertices[i*18+15] = tx / scl
            renderTarget.glowShape.vertices[i*18+16] = ty / scl
            renderTarget.glowShape.vertices[i*18+17] = tz / scl
          })
          renderTarget.glowShape.alpha = .1
          renderTarget.glowShape.color = HSVToHex(rcol[0] + 90/resolution*j - 65, rcol[1], rcol[2])
          renderTarget.glowShape.colorMix = (1 / j / 1e32) ** .05 * alpha * 100 / (1 + resolution)
          renderTarget.glowShape.z = (-j/resolution/5 + 3.3333) / scl
          renderTarget.Draw(renderTarget.glowShape)
        }
      }
    }
    renderTarget.x = rtx
    renderTarget.y = rty
    renderTarget.z = rtz
    renderTarget.roll = rtroll
    renderTarget.pitch = rtpitch
    renderTarget.yaw = rtyaw
  }
}

const Reflect = (a, n) => {
  let d1 = Math.hypot(...a)+.00001
  let d2 = Math.hypot(...n)+.00001
  a[0]/=d1
  a[1]/=d1
  a[2]/=d1
  n[0]/=d2
  n[1]/=d2
  n[2]/=d2
  let dot = -a[0]*n[0] + -a[1]*n[1] + -a[2]*n[2]
  let rx = -a[0] - 2 * n[0] * dot
  let ry = -a[1] - 2 * n[1] * dot
  let rz = -a[2] - 2 * n[2] * dot
  return [-rx*d1, -ry*d1, -rz*d1]
}

const PointInPoly2D = (X, Y, poly) => {
  var ax = 0, ay = 0, ct = 0
  var X1, Y1, X2, Y2, X3, Y3, X4, Y4
  poly.map(v => {
    ax += v[0]
    ay += v[1]
    ct ++
  })
  ax /= ct
  ay /= ct
  
  X1 = X //ax
  Y1 = Y //ay
  X2 = 1E6
  Y2 = 1E6
  ct = 0
  var l
  poly.map((v, i) => {
    l = i
    X3 = poly[l][0]
    Y3 = poly[l][1]
    l = (i+1) % poly.length
    X4 = poly[l][0]
    Y4 = poly[l][1]
    if(Intersects(X1,Y1,X2,Y2,X3,Y3,X4,Y4)) ct++
  })
  return ct == 1
}

const Intersects = (A,B,M,D,E,F,G,H)=>{
  var K, J, L
  return (K=((G-E)*(B-F)-(H-F)*(A-E))/(J=(H-F)*(M-A)-(G-E)*(D-B)))>=0&&K<=1&&(L=((M-A)*(B-F)-(D-B)*(A-E))/J)>=0&&L<=1?[A+K*(M-A),B+K*(D-B)]:false
}

const Normal = (facet, autoFlipNormals=false, X1=0, Y1=0, Z1=0) => {
  var ax = 0, ay = 0, az = 0, crs, d
  facet.map(q_=>{ ax += q_[0], ay += q_[1], az += q_[2] })
  ax /= facet.length, ay /= facet.length, az /= facet.length
  var b1 = facet[2][0]-facet[1][0], b2 = facet[2][1]-facet[1][1], b3 = facet[2][2]-facet[1][2]
  var c1 = facet[1][0]-facet[0][0], c2 = facet[1][1]-facet[0][1], c3 = facet[1][2]-facet[0][2]
  crs = [b2*c3-b3*c2,b3*c1-b1*c3,b1*c2-b2*c1]
  d = Math.hypot(...crs)+.0001
  var nls = 1 //normal line length
  crs = crs.map(q=>q/d*nls)
  var X1_ = ax, Y1_ = ay, Z1_ = az
  var flip = 1
  if(autoFlipNormals){
    var d1_ = Math.hypot(X1_-X1,Y1_-Y1,Z1_-Z1)
    var d2_ = Math.hypot(X1-(ax + crs[0]/99),Y1-(ay + crs[1]/99),Z1-(az + crs[2]/99))
    flip = d2_>d1_?-1:1
  }
  var X2_ = ax + (crs[0]*=flip), Y2_ = ay + (crs[1]*=flip), Z2_ = az + (crs[2]*=flip)
  
  //return [X2_-X1_, Y2_-Y1_, Z2_-Z1_]
  return [X1_, Y1_, Z1_, X2_, Y2_, Z2_]
}


const UnloadFPSControls = async (renderer) => {
  renderer.cameraMode     = 'default'
  //renderer.crosshairMap   = ''
  renderer.showCrosshair  = false
  //renderer.crosshairSel   = 0
  renderer.useFPSControls = false
}

const LoadFPSControls = async (renderer, options) => {

  renderer.grav   = .01
  renderer.mspeed = 1
  renderer.rspeed = 1
  renderer.cameraMode            = 'fps'
  renderer.crosshairMap          = ''
  renderer.showCrosshair         = true
  renderer.crosshairSize         = 1
  renderer.lastInteraction       = 0
  renderer.hasTraction           = true
  renderer.focusRequiredForMouse = true
  renderer.flyMode               = false
  renderer.useKeys               = true
  renderer.crosshairSel          = 0
  renderer.crosshairAlpha        = .6
  renderer.useFPSControls        = true
  var crosshairs = Array(4).fill().map((v, i) => `${ModuleBase}/resources/crosshairs/crosshair${i+1}.png`)
  if(typeof options != 'undefined'){
    Object.keys(options).forEach((key, idx) =>{
      switch(key.toLowerCase()){
        case 'mspeed': renderer.mspeed = +options[key]; break
        case 'rspeed': renderer.rspeed = +options[key]; break
        case 'grav': renderer.grav = +options[key]; break
        case 'crosshairsel': renderer.crosshairSel = +options[key]; break
        case 'crosshairsize': renderer.crosshairSize = +options[key]; break
        case 'flymode': renderer.flyMode = !!options[key]; break
        case 'usekeys': renderer.useKeys = !!options[key]; break
        case 'crosshairmap': renderer.crosshairMap = options[key]; break
        case 'crosshairalpha': renderer.crosshairAlpha = +options[key]; break
        case 'showcrosshair': renderer.showCrosshair = !!options[key]; break
        case 'focusrequiredformouse': renderer.focusRequiredForMouse = !!options[key]; break
      }
    })
  }

  var crosshairsLoaded = false
  renderer.crosshairImages  = Array(crosshairs.length).fill()
  renderer.crosshairImages.map(async (v, i) => {
    renderer.crosshairImages[i] = {
      img: new Image(),
      loaded: false,
    }
    renderer.crosshairImages[i].img.onload = () => {
      renderer.crosshairImages[i].loaded = true
    }
    await fetch(crosshairs[i]).then(res=>res.blob()).then(data => {
      renderer.crosshairImages[i].img.src = URL.createObjectURL(data)
    })
    //return ret
  })
  if(renderer.crosshairMap){
    renderer.crosshairSel = crosshairs.length
    renderer.crosshairImages.push( {img: new Image(), loaded: false} )
    renderer.crosshairImages[renderer.crosshairImages.length - 1].img.onload = () => {
      renderer.crosshairImages[renderer.crosshairImages.length - 1].loaded = true
    }
    await fetch(renderer.crosshairMap).then(res=>res.blob()).then(data => {
      renderer.crosshairImages[renderer.crosshairImages.length-1].img.src = URL.createObjectURL(data)
    })
  }

  if(renderer.useKeys){
    var mx, my
    var mv = .1 * renderer.mspeed
    var rv = .005 * renderer.rspeed
    var rvx = 0
    var rvy = 0
    var px  = 0
    var py  = 0
    var pz  = 0
    renderer.pvx = 0
    renderer.pvy = 0
    renderer.pvz = 0
    var accel = 1
    renderer.rdrag = 1.66
    renderer.pdrag = 1.2
    var mbutton = false
    renderer.keys = Array(256).fill().map((v, i) => false)
    renderer.keyTimers = Array(256).fill(0)
    renderer.keyTimerInterval = .2
    
    window.addEventListener('keydown', e => {
      if(1||document.activeElement.nodeName == 'CANVAS'){
        renderer.keys[e.keyCode] = true
        renderer.lastInteraction = renderer.t
      }
    })
    window.addEventListener('keyup', e => {
      if(1||document.activeElement.nodeName == 'CANVAS'){
        renderer.keys[e.keyCode] = false
        renderer.lastInteraction = renderer.t
      }
    })
    window.addEventListener('mousedown', e => {
      renderer.lastInteraction = renderer.t
      if(e.button === 0 && renderer.useKeys) {
        mbutton = true
        //jump()
        //renderer.c.requestFullscreen()
        var el = document.querySelectorAll('.genericPopup')
        if(!el.length && (1||document.activeElement.nodeName == 'CANVAS')) document.body.requestPointerLock({unadjustedMovement: true})
      }
    })
    window.addEventListener('mouseup', e => {
      renderer.lastInteraction = renderer.t
      if(e.button === 0 && renderer.useKeys) mbutton = false
    })
    window.addEventListener('mousemove', e => {
      renderer.lastInteraction = renderer.t
      if(document.pointerLockElement != null || !renderer.focusRequiredForMouse){
        var rect = renderer.c.getBoundingClientRect()
        mx = (e.pageX - rect.left) / renderer.c.clientWidth * renderer.c.width
        my = (e.pageY - rect.top) / renderer.c.clientHeight* renderer.c.height
        rvx -= e.movementX * rv
        rvy += e.movementY * rv
      }
    })
    
    renderer.doKeys = async () => {

      mv = .1 * renderer.mspeed
      rv = .005 * renderer.rspeed

      renderer.yaw += rvx
      renderer.pitch += rvy
      renderer.pitch = Math.min(Math.PI/2, Math.max(-Math.PI/2, renderer.pitch))
      rvx /= renderer.rdrag
      rvy /= renderer.rdrag
      
      renderer.x += renderer.pvx
      renderer.y += renderer.pvy
      renderer.z += renderer.pvz
      if((1||document.activeElement.nodeName == 'CANVAS') && (renderer.hasTraction || renderer.flyMode)){
        renderer.pvx /= renderer.pdrag
        renderer.pvy /= renderer.pdrag
        renderer.pvz /= renderer.pdrag
      }

      if(renderer.flyMode && (1||document.activeElement.nodeName == 'CANVAS')){
        var p1 = -renderer.yaw + Math.PI
        var p2 = renderer.pitch
        switch(renderer.mouseButton){
          case 1:
            renderer.pvx -= S(p1) * S(p2) * mv * accel
            renderer.pvy += C(p2) * mv * accel
            renderer.pvz -= C(p1) * S(p2) * mv * accel
          break
          case 2:
            renderer.pvx += S(p1) * S(p2) * mv * accel
            renderer.pvy -= C(p2) * mv * accel
            renderer.pvz += C(p1) * S(p2) * mv * accel
          break
          default:
          break
        }
      }
      
      accel = 1
      if((1 || document.activeElement.nodeName == 'CANVAS') &&
        (renderer.hasTraction || renderer.flyMode)) renderer.keys.map((v, i) => {
        if(renderer.keys[i]){
          switch(i){
            case 16:  // shift
              accel = 3
            break
            case 37:  // left arrow
              rvx += rv * 12
            break
            case 38:  // up arrow
              rvy -= rv * 12
            break
            case 39:  // right arrow
              rvx -= rv * 12
            break
            case 40:  // down arrow
              rvy += rv * 12
            break
            case 87:  //w
              var p1 = -renderer.yaw + Math.PI
              var p2 = renderer.pitch + Math.PI / 2
              if(renderer.flyMode){
                renderer.pvx += S(p1) * S(p2) * mv * accel
                renderer.pvy -= C(p2) * mv * accel
                renderer.pvz += C(p1) * S(p2) * mv * accel
              }else{
                renderer.pvx += S(p1) * mv * accel
                renderer.pvz += C(p1) * mv * accel
              }
            break
            case 65:  //a
              var p1 = -renderer.yaw + Math.PI / 2
              var p2 = renderer.pitch + Math.PI / 2
              if(renderer.flyMode){
                renderer.pvx += S(p1) * mv * accel
                renderer.pvz += C(p1) * mv * accel
              }else{
                renderer.pvx += S(p1) * mv * accel
                renderer.pvz += C(p1) * mv * accel
              }
            break
            case 83:  //s
              var p1 = -renderer.yaw + Math.PI
              var p2 = renderer.pitch + Math.PI / 2
              if(renderer.flyMode){
                renderer.pvx -= S(p1) * S(p2) * mv * accel
                renderer.pvy += C(p2) * mv * accel
                renderer.pvz -= C(p1) * S(p2) * mv * accel
              }else{
                renderer.pvx -= S(p1) * mv * accel
                renderer.pvz -= C(p1) * mv * accel
              }
            break
            case 68:  //d
              var p1 = -renderer.yaw + Math.PI / 2
              var p2 = renderer.pitch + Math.PI / 2
              if(renderer.flyMode){
                renderer.pvx += -S(p1) * mv * accel
                renderer.pvz += -C(p1) * mv * accel
              }else{
                renderer.pvx += -S(p1) * mv * accel
                renderer.pvz += -C(p1) * mv * accel
              }
            break
            case 32:  //space
            break
          }
        }
      })
    }
  }
}

const ShouldDisableDepth = shape => {
  //return false
  return ((!shape.isParticle) && (!shape.isLine) &&
         (shape.isLight || shape.isSprite ||
          shape.shapeArrayIsSprite)) || shape.disableDepthTest
}

const AnimationLoop = (renderer, func) => {
  
  const loop2D = async () => {
    if(renderer.ready && typeof window[func] != 'undefined') await window[func]()
    renderer.t = ((new Date()).getTime() - InitialTime) * .001
    requestAnimationFrame(loop2D)
  }
  
  const loop = async () => {
    Overlay.margin = renderer.margin
    Overlay.rsz()
    Overlay.width = renderer.width
    Overlay.height = renderer.height
    Overlay.c.width = renderer.c.width
    Overlay.c.height = renderer.c.height
    renderer.frameCount ++
    
    if(renderer.ready && typeof window[func] != 'undefined') await window[func]()
    //if(typeof window[func] != 'undefined') await window[func]()
      
    // mimic shader rotation function, for z-sorting.
    // transparent objects must be drawn in reverse depth order
    var queues = [ 'alphaQueue', 'lineQueue', 'particleQueue', 'glowQueue' ]
    
    queues.forEach(queueType => {
      if(renderer[queueType].length){
        if(queueType == 'glowQueue'){
          var forSort = []
          var vec

          renderer.ctx.blendFunc(renderer.ctx.SRC_ALPHA, renderer.ctx.ONE);
          renderer.ctx.enable(renderer.ctx.BLEND)
          
          renderer[queueType].map((v, i) => {
            var X = v.x + renderer.x
            var Y = v.y + renderer.y
            var Z = v.z + renderer.z
            vec = R(X,Y,Z, {roll: renderer.roll,
                            pitch: renderer.pitch,
                            yaw: renderer.yaw}, false)
                            
            //var camz = renderer.z / 1e3 * renderer.fov
            //forSort.push({idx: i, z: camz + vec[2]})
            forSort.push({idx: i, z: Math.hypot(
                                      renderer.x + vec[0],
                                      renderer.y + vec[1],
                                      renderer.z + vec[2]) })
          })
          forSort.sort((a, b) => b.z - a.z)

          renderer[queueType].map((alphaShape, idx) => {

            var shape = renderer[queueType][forSort[idx].idx].geometry
            Glow(shape, shape.glowColor, shape.glowAlpha,
                 shape.glowIncludeShape, shape.glowRadius,
                 shape.glowResolution, shape.glowRenderTarget)
          })
          
          // disable alpha
          renderer.ctx.blendFunc(renderer.ctx.ONE, renderer.ctx.ZERO)
          renderer.ctx.disable(renderer.ctx.BLEND)
        }else{
          var forSort = []
          var vec
          
          renderer.ctx.blendFunc(renderer.ctx.SRC_ALPHA, renderer.ctx.ONE);
          renderer.ctx.enable(renderer.ctx.BLEND)
          
          renderer[queueType].map((v, i) => {
            var X = v.x + renderer.x
            var Y = v.y + renderer.y
            var Z = v.z + renderer.z
            vec = R(X,Y,Z, {roll: renderer.roll,
                            pitch: renderer.pitch,
                            yaw: renderer.yaw}, false)
                            
            //var camz = renderer.z / 1e3 * renderer.fov
            //forSort.push({idx: i, z: camz + vec[2]})
            forSort.push({idx: i, z: Math.hypot(
                                      renderer.x + vec[0],
                                      renderer.y + vec[1],
                                      renderer.z + vec[2]) })
          })
          forSort.sort((a, b) => b.z - a.z)
          renderer[queueType].map(async (alphaShape, idx) => {


            var shape      = renderer[queueType][forSort[idx].idx].geometry
            var tempVerts  = shape.vertices
            var tempSize   = shape.size
            shape.size = renderer[queueType][forSort[idx].idx].size
            shape.vertices = renderer[queueType][forSort[idx].idx].vertices
            shape.x = renderer[queueType][forSort[idx].idx].x
            shape.y = renderer[queueType][forSort[idx].idx].y
            shape.z = renderer[queueType][forSort[idx].idx].z
            shape.roll = renderer[queueType][forSort[idx].idx].roll
            shape.pitch = renderer[queueType][forSort[idx].idx].pitch
            shape.yaw = renderer[queueType][forSort[idx].idx].yaw
            
            if(ShouldDisableDepth(shape)) renderer.ctx.disable(renderer.ctx.DEPTH_TEST)

            var penumbra = shape.penumbra
            for(var m = 1 + ((shape.isLine ||shape.isParticle)
                              && penumbra ? 1 : 0); m--;){
              renderer.Draw(shape, true, (shape.isParticle || shape.isLine)
                                                 && penumbra && !m)
            }
              
            if(ShouldDisableDepth(shape)) renderer.ctx.enable(renderer.ctx.DEPTH_TEST)

            shape.vertices = tempVerts
            shape.size = tempSize
          })
          
          // disable alpha
          renderer.ctx.blendFunc(renderer.ctx.ONE, renderer.ctx.ZERO)
          renderer.ctx.disable(renderer.ctx.BLEND)
        }
        renderer[queueType] = []
      }
    })
    
    renderer.t = ((new Date()).getTime() - InitialTime) * .001
    requestAnimationFrame(loop)
    
    if(renderer.cameraMode == 'fps'){
      if(renderer.useKeys && renderer.doKeys){
        await renderer.doKeys()
      }
      if(renderer.showCrosshair && renderer.crosshairImages[renderer.crosshairSel].loaded) {
        var s = 200 * renderer.crosshairSize
        Overlay.ctx.globalAlpha = renderer.crosshairAlpha
        Overlay.ctx.drawImage(renderer.crosshairImages[renderer.crosshairSel].img,
          Overlay.width / 2 - s/2, Overlay.height / 2 - s/2, s, s)
        Overlay.ctx.globalAlpha = 1
      }
    }
  }
  if(renderer.attachToBody && renderer.context.mode == 'webgl2'){
    renderer.ready = true
    loop()
  }
  if(renderer.attachToBody && renderer.context.mode == '2d'){
    renderer.ready = true
    loop2D()
  }
}

const RGBToHSV = (R, G, B) => HSVFromRGB(R, G, B)

const HSVFromRGB = (R, G, B) => {
  let R_=R/255
  let G_=G/255
  let B_=B/255
  let Cmin = Math.min(R_,G_,B_)
  let Cmax = Math.max(R_,G_,B_)
  let val = Cmax //(Cmax+Cmin) / 2
  let delta = Cmax-Cmin
  let sat = Cmax ? delta / Cmax: 0
  let min=Math.min(R,G,B)
  let max=Math.max(R,G,B)
  let hue = 0
  if(delta){
    if(R>=G && R>=B) hue = (G-B)/(max-min)
    if(G>=R && G>=B) hue = 2+(B-R)/(max-min)
    if(B>=G && B>=R) hue = 4+(R-G)/(max-min)
  }
  hue*=60
  while(hue<0) hue+=360;
  while(hue>=360) hue-=360;
  return [hue, sat, val]
}

const DrawRotatedImage = (image, x, y, width, height, angle, context) => {
  context.save()
  context.translate(x, y)
  context.rotate(-angle)
  context.drawImage(image, -width/2, -height/2, width, height)
  context.restore()
}
  
const ShiftArray = (ar, dir) => {
  var ret = Array(ar.length).fill()
  for(var i = 0; i < ar.length; i++){
    var x = i%ar.length
    switch(dir){
      case 'left': x--; break
      case 'right': x++; break
    }
    if(x < 0) x = width - 1
    x %= width
    var nidx = x
    ret[i] = ar[nidx]
  }
  for(var i = 0; i < ar.length; i++) ar[i] = ret[i]
  return ret
}

const ShiftArray2D = (ar, dir, width) => {
  var ret = Array(ar.length).fill()
  for(var i = 0; i < ar.length; i++){
    var x = i%width
    var y = i/width |0
    switch(dir){
      case 'left': x--; break
      case 'up': y++; break
      case 'right': x++; break
      case 'down': y--; break
    }
    if(x < 0) x = width - 1
    if(y < 0) y += ar.length / width | 0
    x %= width
    y %= ar.length / width | 0
    var nidx = x + y * width
    ret[i] = ar[nidx]
  }
  for(var i = 0; i < ar.length; i++) ar[i] = ret[i]
  return ret
}

const ShiftArray3D = (ar, dir, width, height) => {
  var ret = Array(ar.length).fill()
  for(var i = 0; i < ar.length; i++){
    var x = i%width
    var y = (i/width |0) % height
    var z = i/width/height |0
    switch(dir){
      case 'left': x--; break
      case 'up': y++; break
      case 'right': x++; break
      case 'down': y--; break
      case 'forward': z++; break
      case 'backward': z--; break
    }
    if(x < 0) x = width - 1
    if(y < 0) y += height
    if(z < 0) z += ar.length / width / height | 0
    x %= width
    y %= height
    z %= ar.length / width / height | 0
    var nidx = x + y * width + z * width * height
    ret[i] = ar[nidx]
  }
  for(var i = 0; i < ar.length; i++) ar[i] = ret[i]
  return ret
}

const IsArray = ar => typeof ar.length != 'undefined' && typeof ar.forEach != 'undefined'

const HSVToHex = (H, S, V) => HexFromHSV(H, S, V)

const HexFromHSV = (H, S, V) => {
  let ret = RGBFromHSV(H, S, V)
  return RGBToHex(...ret)
}

const HSVToRGB = (H, S, V) => RGBFromHSV(H, S, V)

const RGBFromHSV = (H, S, V) => {
  while(H<0) H+=360;
  while(H>=360) H-=360;
  let C = V*S
  let X = C * (1-Math.abs((H/60)%2-1))
  let m = V-C
  let R_, G_, B_
  if(H>=0 && H < 60)    R_=C, G_=X, B_=0
  if(H>=60 && H < 120)  R_=X, G_=C, B_=0
  if(H>=120 && H < 180) R_=0, G_=C, B_=X
  if(H>=180 && H < 240) R_=0, G_=X, B_=C
  if(H>=240 && H < 300) R_=X, G_=0, B_=C
  if(H>=300 && H < 360) R_=C, G_=0, B_=X
  let R = (R_+m)*255
  let G = (G_+m)*255
  let B = (B_+m)*255
  return [R,G,B]
}

const HexFromRGB = (R, G, B) => RGBToHex(R, G, B)

const RGBToHex = (R, G, B) => {
  let a = '0123456789abcdef'
  let ret = ''
  ret += a[R/16|0]
  ret += a[R-(R/16|0)*16|0]
  ret += a[G/16|0]
  ret += a[G-(G/16|0)*16|0]
  ret += a[B/16|0]
  ret += a[B-(B/16|0)*16|0]
  return Number('0x' + ret)
}

const RGBFromHex = val => HexToRGB(val)
const HexToRGB = val => {
    var b = ((val/256) - (val/256|0)) //* 256|0
    var g = ((val/256**2) - (val/256**2|0)) //* 256|0
    var r = ((val/256**3) - (val/256**3|0)) //* 256|0
    return [r, g, b]
}


const getParams = ctx => {
  var paramNames = Object.keys(Object.getPrototypeOf(ctx))
  paramNames.sort()

  var params = []
  paramNames.map(name => {
    params.push({ name, val: ctx.getParameter(ctx[name]) })
  })
  var popup = document.createElement('div')
  popup.style.position = 'fixed'
  popup.style.zIndex = 100000
  popup.style.left = '50%'
  popup.style.top = '50%'
  popup.style.transform = 'translate(-50%, -50%)'
  popup.style.background = '#0008'
  popup.style.padding = '20px'
  popup.style.width = '600px'
  popup.style.height = '350px'
  popup.style.border = '1px solid #fff4'
  popup.style.borderRadius = '5px'
  popup.style.fontFamily = 'monospace'
  popup.style.fontSize = '20px'
  popup.style.color = '#fff'
  var titleEl = document.createElement('div')
  titleEl.style.fontSize = '24px'
  titleEl.style.color = '#0f8c'
  titleEl.innerHTML = `rendering context parameters` + '<br><br>'
  popup.appendChild(titleEl)
  var output = document.createElement('div')
  //output.id = 'shapeDataOutput' + geometry.name + geometry.shapeType
  output.style.minWidth = '100%'
  output.style.height = '250px'
  output.style.background = '#333'
  output.style.border = '1px solid #fff4'
  output.style.overflowY = 'auto'
  output.style.wordWrap = 'break-word'
  output.style.color = '#888'
  output.style.fontSize = '10px'
  popup.appendChild(output)
  var copyButton = document.createElement('button')
  copyButton.style.border = 'none'
  copyButton.style.padding = '3px'
  copyButton.style.cursor = 'pointer'
  copyButton.fontSize = '20px'
  copyButton.style.borderRadius = '10px'
  copyButton.style.margin = '10px'
  copyButton.style.minWidth = '100px'
  copyButton.innerHTML = '📋 copy'
  copyButton.title = "copy shape data to clipboard"
  copyButton.onclick = () => {
    var range = document.createRange()
    range.selectNode(output)
    window.getSelection().removeAllRanges()
    window.getSelection().addRange(range)
    document.execCommand("copy")
    window.getSelection().removeAllRanges()
    copyButton.innerHTML = 'COPIED!'
    setTimeout(() => {
      copyButton.innerHTML = '📋 copy'
    } , 1000)
  }
  popup.appendChild(copyButton)
  var closeButton = document.createElement('button')
  closeButton.onclick = () => popup.remove()
  
  closeButton.style.border = 'none'
  closeButton.style.padding = '3px'
  closeButton.style.cursor = 'pointer'
  closeButton.fontSize = '20px'
  closeButton.style.borderRadius = '10px'
  closeButton.style.margin = '10px'
  closeButton.style.background = '#faa'
  closeButton.style.minWidth = '100px'
  closeButton.innerHTML = 'close'
  popup.appendChild(closeButton)
  
  output.innerHTML = JSON.stringify(params)
  document.body.appendChild(popup)
}

const Quat = axis => {
  var S = Math.sin
  var C = Math.cos
  var cosa = C(axis[0]), sina = S(axis[0])
  var cosb = C(axis[1]), sinb = S(axis[1])
  var cosc = C(axis[2]), sinc = S(axis[2])
  var xx = cosa*cosb
  var xy = cosa*sinb*sinc - sina*cosc
  var xz = cosa*sinb*cosc + sina*sinc
  var yx = sina*cosb
  var yy = sina*sinb*sinc + cosa*cosc
  var yz = sina*sinb*cosc - cosa*sinc
  var zx = -sinb
  var zy = cosb*sinc
  var zz = cosb*cosc
  return [xx + xy + xz, yx + yy + yz, zx + zy + zz]
}


const ShapeArray = {
  push: async (renderer, shape) => {
    console.log('push')
    //for(var i = 0; i < renderer.shapeArray.data.length; i+=3){
    //}
    renderer.dataArray.items.push(shape)
  },
  pop: async (renderer, shape) => {
    console.log('pop')
  },
  insert: async (renderer, shape) => {
    console.log('insert')
  },
  slice: async (renderer, shape) => {
    console.log('slice')
  },
  test: (renderer, ar, dataTexture, dtwidth, dtheight) => {
    var margin = 1
    var tx, ty, width = (ar.length ** .5) |0, p, ct = 0, tx2, ty2
    var owidth = width
    width += margin
    tx = dtwidth  / 2
    ty = dtheight / 2
    var clear = false, ax, ay, pip
    if(renderer.dataArray.items.length){
      clear = false
      do{
        var d = Math.hypot(dtwidth, dtheight)
        for(var j = 0; !clear && j<d; j += width* 1|0){
          var sd = 3
          for(var i = sd; !clear && i--;){
            if(!clear){
              tx2 = (tx + S(p=Math.PI*2/sd * i + ct/3 + renderer.t * 16) * j - width / 2) | 0
              ty2 = (ty + C(p) * j / (16/9) - width / 2)  | 0
              if(tx2 >= 0 && tx2 + width < dtwidth && ty2 >= 0 && ty2 + width < dtheight){
                var poly1 = [
                  [tx2, ty2],
                  [tx2 + width, ty2],
                  [tx2 + width, ty2 + width],
                  [tx2, ty2 + width],
                ]
                pip = false
                renderer.dataArray.items.forEach((item, idx) => {
                  if(!pip){
                    var poly2 = [
                      [item.posx, item.posy],
                      [item.posx + item.width, item.posy],
                      [item.posx + item.width, item.posy + item.width],
                      [item.posx, item.posy + item.width],
                    ]
                    poly1.forEach(vert => {
                      if(PointInPoly2D(vert[0], vert[1], poly2)) pip = true
                    })
                    poly2.forEach(vert => {
                      if(PointInPoly2D(vert[0], vert[1], poly1)) pip = true
                    })
                  }
                })
                if(!pip && !clear){
                  clear = true, ax = tx2, ay = ty2
                }
              }
            }
          }
          ct++
        }
      }while(ct < 1e4 && !clear);
    }else{
      clear = true
      ax = tx | 0, ay = ty | 0
    }
    renderer.dataArray.items.push({
      array: ar,
      posx: ax,
      posy: ay,
      width: width
    })
    ar.forEach((v, i) =>{
      var x = ax + i%owidth
      var y = ay + i/owidth | 0
      var j = (x + (y * dtwidth) | 0) * 4 | 0
      dataTexture[j + 0] = v[0] | 0
      dataTexture[j + 1] = v[1] | 0
      dataTexture[j + 2] = v[2] | 0
      dataTexture[j + 3] = 255
        
    })
    var envWidth = 0
    var envHeight = 0
    var maxx = -6e6
    var maxy = -6e6
    var minx = 6e6
    var miny = 6e6
    renderer.dataArray.items.forEach((v, i) => {
      if(v.posx < minx) minx = v.posx
      if(v.posx > maxx) maxx = v.posx
      if(v.posy < miny) miny = v.posy
      if(v.posy > maxy) maxy = v.posy
    })
    envWidth = maxx //minx + (maxx - minx)
    envHeight = maxy //miny + (maxy - miny)
    return [envWidth, envHeight]
  },
}

const GenHash = data => Hash.GenHash(data)

var Overlay        // for sketch-up, e.g. shape-bounding graphics
Overlay = await Renderer({ context: { mode: '2d', margin: 0 } })
Overlay.c.style.background = '#0000'
Overlay.c.style.zIndex = 10

var scratchHeightMap = document.createElement('canvas')
var SHMctx = scratchHeightMap.getContext('2d', {willReadFrequently: true})
var SHMdata

export {
  Renderer,
  LoadGeometry,
  BasicShader,
  DestroyRenderer,
  ResizeRenderer,
  DestroyShape,
  AnimationLoop,
  Tetrahedron,
  Cube,
  Octahedron,
  Icosahedron,
  Dodecahedron,
  Cylinder,
  ShapeArray,
  ShapeFromArray,
  Torus,
  DownloadCustomShape,
  LoadAnimationFromZip,
  DrawAnimation,
  TorusKnot,
  Rectangle,
  Q, R, R_ypr, R_pyr, R_rpy,
  ComputeNormalAssocs,
  SyncNormals,
  Intersects,
  PointInPoly2D,
  PointInPoly3D,
  ShapeToLines,
  ShowBounding,
  ProcessShapeArray,
  ApplyShapeData,
  DrawRotatedImage,
  GetShaderCoord,
  Reflect,
  Normal,
  BSpline,
  Quat,
  Glow,
  CurveTo,
  InitialTime,
  ShiftArray,
  ShiftArray2D,
  ShiftArray3D,
  ImageToPo2,
  LoadOBJ,
  IsPowerOf2,
  RGBToHSV,
  HSVToHex,
  HSVFromRGB,
  HexFromHSV,
  HSVToRGB,
  RGBFromHSV,
  HexFromRGB,
  RGBToHex,
  RGBFromHex,
  HexToRGB,
  GeoSphere,
  ModuleBase,
  LoadFPSControls,
  UnloadFPSControls,
  GetGlyphLuminosities,
  SceneToASCII,
  GeometryFromRaw,
  Overlay,
  GenHash,
  IsArray,
}