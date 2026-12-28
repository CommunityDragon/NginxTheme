/** Khronos's validator comes without types: the part of its report the tests read */
declare module "gltf-validator" {
  export interface Report {
    issues: {
      numErrors: number;
      numWarnings: number;
      messages: { code: string; message: string; pointer?: string; severity: number }[];
    };
    info: { animationCount: number; materialCount: number; totalVertexCount: number };
  }
  export function validateBytes(
    data: Uint8Array,
    options?: { maxIssues?: number },
  ): Promise<Report>;
}
