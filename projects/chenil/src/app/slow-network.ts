import { HttpInterceptorFn } from '@angular/common/http';
import { delay } from 'rxjs';

/** Le chenil est à la campagne: 800 ms de latence, sinon on ne voit jamais l'état « chargement ». */
export const slowNetwork: HttpInterceptorFn = (req, next) => next(req).pipe(delay(800));
