export interface GpuProbeResult {
  isSoftwareGl: boolean;
  gpuName: string;
}

let cachedProbe: GpuProbeResult | null = null;

/**
 * Probes WebGL2 renderer string once per session so switching between the 3D
 * workshop and workbench never pays the cost of creating/losing extra contexts.
 */
export function getGpuProbeInfo(): GpuProbeResult {
  if (cachedProbe) return cachedProbe;

  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) {
      cachedProbe = { isSoftwareGl: true, gpuName: 'Software WebGL' };
      return cachedProbe;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || 'WebGL2');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedProbe = {
      gpuName: gpu,
      isSoftwareGl: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu),
    };
    return cachedProbe;
  } catch {
    cachedProbe = { isSoftwareGl: true, gpuName: 'Software Fallback' };
    return cachedProbe;
  }
}
