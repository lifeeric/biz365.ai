declare module 'passport-apple' {
  import { Strategy } from 'passport';
  
  interface AppleStrategyOptions {
    clientID: string;
    teamID: string;
    keyID: string;
    privateKeyString: string;
    callbackURL: string;
    scope?: string[];
  }
  
  interface AppleProfile {
    id: string;
    email?: string;
    name?: {
      firstName?: string;
      lastName?: string;
    };
  }
  
  export class Strategy extends Strategy {
    constructor(
      options: AppleStrategyOptions,
      verify: (
        accessToken: string,
        refreshToken: string,
        idToken: string,
        profile: AppleProfile,
        done: (error: any, user?: any) => void
      ) => void
    );
    
    authenticate(req: any, options?: any): any;
  }
}
