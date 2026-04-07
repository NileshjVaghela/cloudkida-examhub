import AWSXRay from 'aws-xray-sdk';

// Check if X-Ray is enabled via environment variable
const isXRayEnabled = process.env.XRAY_ENABLED === 'true';

// Configure X-Ray based on environment
let xray: typeof AWSXRay;

if (isXRayEnabled) {
  // Production X-Ray configuration
  xray = AWSXRay.captureAWS(require('aws-sdk'));
  
  // Set X-Ray configuration
  AWSXRay.config([
    AWSXRay.plugins.ECSPlugin,
    AWSXRay.plugins.EC2Plugin
  ]);
  
  // Configure sampling rules (optional)
  AWSXRay.middleware.setSamplingRules({
    version: 2,
    default: {
      fixed_target: 1,
      rate: 0.1
    }
  });
} else {
  // No-op client for local development
  xray = {
    captureFunc: (_name: string, fn: Function) => fn(),
    captureAsyncFunc: (_name: string, fn: Function) => fn(),
    captureHTTPs: (module: any) => module,
    captureHTTPsGlobal: (module: any) => module,
    captureAWS: (aws: any) => aws,
    captureMySQL: (mysql: any) => mysql,
    capturePostgreSQL: (pg: any) => pg,
    getSegment: () => null,
    setSegment: () => {},
    middleware: {
      express: {
        openSegment: () => (_req: any, _res: any, next: any) => next(),
        closeSegment: () => (_req: any, _res: any, next: any) => next()
      }
    },
    express: {
      openSegment: () => (_req: any, _res: any, next: any) => next(),
      closeSegment: () => (_req: any, _res: any, next: any) => next()
    }
  } as any;
}

export { xray, isXRayEnabled };
