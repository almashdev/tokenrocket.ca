// The mobile API's one refusal type. Its own file, so the view files can import it without importing mobile.ts, which
// imports every view file (a cycle there made the production build fail: "Cannot access before initialization").
type Code = 'auth' | 'not_found' | 'refused' | 'rate' | 'bad_request' | 'update_app';
export class ApiRefusal extends Error { constructor(public code: Code, message: string, public status: number) { super(message); } }
