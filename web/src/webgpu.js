// WebGPU host bindings. The Rust client writes the complete instance stream
// in draw order, so both passes can consume one upload using firstInstance.
async function webgpu(canvas, meshes, poses, source) {
  if (!navigator.gpu) throw Error('WebGPU is unavailable');
  const adapter = await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
  if (!adapter) throw Error('No WebGPU adapter');
  const device = await adapter.requestDevice();
  try {
    device.pushErrorScope('validation');
    device.pushErrorScope('out-of-memory');
    const format = navigator.gpu.getPreferredCanvasFormat();
    const module = device.createShaderModule({code:source, label:'Forest'});
    if (module.getCompilationInfo) {
      const info = await module.getCompilationInfo();
      const errors = info.messages.filter(m => m.type === 'error');
      if (errors.length) throw Error(errors.map(m => m.lineNum + ': ' + m.message).join('\n'));
    }

    const frames = device.createBindGroupLayout({entries:[
      {binding:0, visibility:GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer:{}},
      {binding:1, visibility:GPUShaderStage.VERTEX, buffer:{type:'read-only-storage'}},
    ]});
    const materials = device.createBindGroupLayout({entries:[
      {binding:0, visibility:GPUShaderStage.FRAGMENT, texture:{}},
      {binding:1, visibility:GPUShaderStage.FRAGMENT, sampler:{}},
      {binding:2, visibility:GPUShaderStage.FRAGMENT, texture:{sampleType:'depth'}},
      {binding:3, visibility:GPUShaderStage.FRAGMENT, sampler:{type:'comparison'}},
      {binding:4, visibility:GPUShaderStage.FRAGMENT, texture:{}},
      {binding:5, visibility:GPUShaderStage.FRAGMENT, texture:{}},
      {binding:6, visibility:GPUShaderStage.FRAGMENT, sampler:{}},
    ]});
    const layout = device.createPipelineLayout({bindGroupLayouts:[frames, materials]});
    const buffers = [
      {arrayStride:48, attributes:[
        {shaderLocation:0, offset:0, format:'float32x3'},
        {shaderLocation:1, offset:12, format:'float32x3'},
        {shaderLocation:2, offset:24, format:'float32x3'},
        {shaderLocation:3, offset:36, format:'float32x2'},
        {shaderLocation:4, offset:44, format:'float32'},
      ]},
      {arrayStride:64, stepMode:'instance', attributes:[0,1,2,3].map(i =>
        ({shaderLocation:5+i, offset:i*16, format:'float32x4'}))},
    ];
    const depth = {format:'depth24plus', depthWriteEnabled:true, depthCompare:'less'};
    const samples = 4;
    const blend = {
      color:{srcFactor:'src-alpha', dstFactor:'one-minus-src-alpha'},
      // Contact shadows and drifting pollen preserve the surface's blur.
      alpha:{srcFactor:'zero', dstFactor:'one'},
    };
    const scenePipeline = contact => device.createRenderPipelineAsync({
      layout, label:contact ? 'Contact shadows and pollen' : 'Forest',
      vertex:{module, entryPoint:'sceneVertex', buffers},
      fragment:{module, entryPoint:'sceneFragment', targets:[contact ? {format, blend} : {format}]},
      depthStencil:{...depth, depthWriteEnabled:!contact},
      multisample:{count:samples},
    });
    const [sun, scene, contact, mip, lens] = await Promise.all([
      device.createRenderPipelineAsync({
        layout:device.createPipelineLayout({bindGroupLayouts:[frames]}),
        label:'Sun', vertex:{module, entryPoint:'sunVertex', buffers}, depthStencil:depth,
      }),
      scenePipeline(false), scenePipeline(true),
      device.createRenderPipelineAsync({
        layout:'auto', label:'Generate mipmaps', vertex:{module, entryPoint:'fullscreen'},
        fragment:{module, entryPoint:'mipFragment', targets:[{format:'rgba8unorm'}]},
      }),
      device.createRenderPipelineAsync({
        layout:'auto', label:'Depth of field', vertex:{module, entryPoint:'fullscreen'},
        fragment:{module, entryPoint:'lensFragment', targets:[{format}]},
      }),
    ]);

    const {queue} = device;
    function upload(data, usage) {
      const buffer = device.createBuffer({size:data.byteLength, usage, mappedAtCreation:true});
      new Uint8Array(buffer.getMappedRange()).set(
        new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
      buffer.unmap();
      return buffer;
    }
    const cameraBuffer = device.createBuffer({
      size:64, usage:GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const frame = device.createBindGroup({layout:frames, entries:[
      {binding:0, resource:{buffer:cameraBuffer}},
      {binding:1, resource:{buffer:upload(poses, GPUBufferUsage.STORAGE)}},
    ]});
    const shadowMap = device.createTexture({
      size:[2048,2048], format:depth.format,
      usage:GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    }).createView();
    const comparison = device.createSampler({
      compare:'less-equal', minFilter:'linear', magFilter:'linear',
    });
    const sampler = device.createSampler({
      minFilter:'linear', magFilter:'linear', mipmapFilter:'linear',
    });
    const surface = {minFilter:'linear', magFilter:'linear', mipmapFilter:'linear', maxAnisotropy:4};
    const detail = device.createSampler(surface);
    const repeat = device.createSampler({...surface, addressModeU:'repeat', addressModeV:'repeat'});
    const uploads = device.createCommandEncoder();
    const mipBindings = mip.getBindGroupLayout(0);
    function texture(image) {
      const w = image?.width ?? 1, h = image?.height ?? 1;
      const levels = 1 + Math.floor(Math.log2(Math.max(w,h)));
      const tex = device.createTexture({
        size:[w,h], format:'rgba8unorm', mipLevelCount:levels,
        usage:GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
      });
      if (image?.channels) {
        queue.writeTexture({texture:tex}, image.channels, {bytesPerRow:w*4}, [w,h]);
      } else if (image) {
        queue.copyExternalImageToTexture({source:image}, {texture:tex}, [w,h]);
      } else {
        queue.writeTexture({texture:tex}, new Uint8Array([255,255,255,255]), {}, [1,1]);
      }
      const view = baseMipLevel => tex.createView({baseMipLevel, mipLevelCount:1});
      let previous = view(0);
      for (let i = 1; i < levels; i++) {
        const next = view(i);
        const pass = uploads.beginRenderPass({
          colorAttachments:[{view:next, loadOp:'clear', storeOp:'store'}],
        });
        pass.setPipeline(mip);
        pass.setBindGroup(0, device.createBindGroup({layout:mipBindings, entries:[
          {binding:2, resource:previous}, {binding:3, resource:sampler},
        ]}));
        pass.draw(3);
        pass.end();
        previous = next;
      }
      return tex.createView();
    }
    const white = texture(null);
    const loam = texture({width:512, height:512, channels:meshes.find(m => m.name === 'banks').loam});
    const relief = texture(meshes.find(m => m.name === 'twig').relief);
    // Reuse the worker buffers and material for the minim batch.
    const batches = [];
    for (const [index,mesh] of meshes.entries()) {
      const shared = meshes.indexOf(mesh);
      if (shared < index) {
        batches.push(batches[shared]);
        continue;
      }
      batches.push({
        vertices:upload(mesh.vertices, GPUBufferUsage.VERTEX),
        indices:upload(mesh.indices, GPUBufferUsage.INDEX),
        count:mesh.indices.length,solid:mesh.solid,noShadow:mesh.noShadow,
        material:device.createBindGroup({layout:materials, entries:[
          {binding:0, resource:mesh.texture ? texture(mesh.texture) : white},
          {binding:1, resource:detail},
          {binding:2, resource:shadowMap},
          {binding:3, resource:comparison},
          {binding:4, resource:relief},
          {binding:5, resource:loam},
          {binding:6, resource:repeat},
        ]}),
      });
    }
    queue.submit([uploads.finish()]);

    // Up to 1,000 benchmark workers with cargo and contact shadows,
    // plus foliage, scenery, alates and pollen, at 64 bytes per instance.
    const instances = device.createBuffer({
      size:3584 * 64, usage:GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
    const context = canvas.getContext('webgpu');
    if (!context) throw Error('WebGPU canvas unavailable');
    context.configure({device, format, alphaMode:'opaque'});
    const memoryError = await device.popErrorScope();
    const validationError = await device.popErrorScope();
    if (memoryError || validationError) throw Error((memoryError || validationError).message);

    let color, z, resolved, colorView, zView, resolvedView, lensInputs;
    function resize(width, height) {
      if (color?.width === width && color.height === height) return;
      color?.destroy();
      z?.destroy();
      resolved?.destroy();
      const target = {size:[width,height], sampleCount:samples, usage:GPUTextureUsage.RENDER_ATTACHMENT};
      color = device.createTexture({...target, format});
      z = device.createTexture({...target, format:depth.format});
      resolved = device.createTexture({
        size:[width,height], format,
        usage:GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      });
      resolvedView = resolved.createView();
      lensInputs = device.createBindGroup({layout:lens.getBindGroupLayout(0), entries:[
        {binding:3, resource:sampler}, {binding:4, resource:resolvedView},
      ]});
      colorView = color.createView();
      zView = z.createView();
    }
    function paint(pass, counts, shadows) {
      pass.setPipeline(shadows ? sun : scene);
      pass.setBindGroup(0, frame);
      pass.setVertexBuffer(1, instances);
      let base = 0;
      for (let i = 0; i < batches.length; i++) {
        const n = counts[i];
        if (!n) continue;
        // Skip the cutaway walls, translucent wings and distant forest.
        if (shadows && batches[i].noShadow) { base += n; continue; }
        if (i === batches.length - 1) {
          if (shadows) break;
          pass.setPipeline(contact);
        }
        const b = batches[i];
        if (!shadows) pass.setBindGroup(1, b.material);
        pass.setVertexBuffer(0, b.vertices);
        pass.setIndexBuffer(b.indices, 'uint32');
        pass.drawIndexed(b.solid, n, 0, 0, base);
        if (!shadows && b.count > b.solid) {
          pass.setPipeline(contact);
          pass.drawIndexed(b.count - b.solid, n, b.solid, 0, base);
        }
        base += n;
      }
      pass.end();
    }
    return function draw(camera, models, counts) {
      if (!canvas.width || !canvas.height) return;
      resize(canvas.width, canvas.height);
      queue.writeBuffer(cameraBuffer, 0, camera);
      queue.writeBuffer(instances, 0, models);
      const encoder = device.createCommandEncoder();
      paint(encoder.beginRenderPass({
        colorAttachments:[],
        depthStencilAttachment:{view:shadowMap, depthLoadOp:'clear', depthClearValue:1, depthStoreOp:'store'},
      }), counts, true);
      paint(encoder.beginRenderPass({
        colorAttachments:[{
          view:colorView, resolveTarget:resolvedView,
          loadOp:'clear', clearValue:[0.078,0.194,0.127,1], storeOp:'discard',
        }],
        depthStencilAttachment:{view:zView, depthLoadOp:'clear', depthClearValue:1, depthStoreOp:'discard'},
      }), counts, false);
      const finish = encoder.beginRenderPass({
        colorAttachments:[{view:context.getCurrentTexture().createView(), loadOp:'clear', storeOp:'store'}],
      });
      finish.setPipeline(lens);
      finish.setBindGroup(0, lensInputs);
      finish.draw(3);
      finish.end();
      queue.submit([encoder.finish()]);
    };
  } catch (error) {
    device.destroy();
    throw error;
  }
}
