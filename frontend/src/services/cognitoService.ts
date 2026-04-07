import {
  CognitoUserPool,
  CognitoUser,
  AuthenticationDetails,
  CognitoUserAttribute,
  CognitoUserSession,
} from 'amazon-cognito-identity-js';

const userPool = new CognitoUserPool({
  UserPoolId: process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID || '',
  ClientId: process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID || '',
});

export interface CognitoAuthResult {
  idToken: string;
  accessToken: string;
  email: string;
  sub: string;
  groups: string[];
}

function extractResult(session: CognitoUserSession): CognitoAuthResult {
  const idToken = session.getIdToken();
  const payload = idToken.decodePayload();
  return {
    idToken: idToken.getJwtToken(),
    accessToken: session.getAccessToken().getJwtToken(),
    email: payload['email'] as string,
    sub: payload['sub'] as string,
    groups: (payload['cognito:groups'] as string[]) || [],
  };
}

export function cognitoLogin(email: string, password: string, captchaToken?: string): Promise<CognitoAuthResult> {
  return new Promise((resolve, reject) => {
    const user = new CognitoUser({ Username: email, Pool: userPool });
    const authDetails = new AuthenticationDetails({
      Username: email,
      Password: password,
      ClientMetadata: captchaToken ? { captchaToken } : undefined,
    } as any);

    user.authenticateUser(authDetails, {
      onSuccess: (session) => resolve(extractResult(session)),
      onFailure: (err) => reject(err),
    });
  });
}

export function cognitoRegister(email: string, password: string, captchaToken?: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const attributes = [new CognitoUserAttribute({ Name: 'email', Value: email })];
    const clientMetadata = captchaToken ? { captchaToken } : undefined;
    (userPool as any).signUp(email, password, attributes, [], (err: any) => {
      if (err) reject(err);
      else resolve();
    }, clientMetadata);
  });
}

export function cognitoConfirm(email: string, code: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const user = new CognitoUser({ Username: email, Pool: userPool });
    user.confirmRegistration(code, true, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

export function cognitoGetCurrentSession(): Promise<CognitoAuthResult | null> {
  return new Promise((resolve) => {
    const user = userPool.getCurrentUser();
    if (!user) return resolve(null);
    user.getSession((err: Error | null, session: CognitoUserSession | null) => {
      if (err || !session || !session.isValid()) return resolve(null);
      resolve(extractResult(session));
    });
  });
}

export function cognitoLogout(): void {
  const user = userPool.getCurrentUser();
  if (user) user.signOut();
}
