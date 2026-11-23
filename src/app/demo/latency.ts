import { HttpInterceptorFn } from '@angular/common/http';
import { delay } from 'rxjs';

/** Pour la démo: 600 ms de latence, sinon le statut « loading » passe trop vite pour être vu. */
export const demoLatency: HttpInterceptorFn = (req, next) => next(req).pipe(delay(600));
