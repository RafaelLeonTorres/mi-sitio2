// Los paquetes que puede importar el código de un ejercicio, ya cargados. El compilador JIT va
// primero: Angular lo necesita para compilar los componentes en el navegador.

import '@angular/compiler';
import * as common from '@angular/common';
import * as http from '@angular/common/http';
import * as core from '@angular/core';
import * as interop from '@angular/core/rxjs-interop';
import * as forms from '@angular/forms';
import * as platform from '@angular/platform-browser';
import * as router from '@angular/router';
import * as rxjs from 'rxjs';
import * as operators from 'rxjs/operators';
import type { Libraries } from './harness';

export const LIBRARIES: Libraries = {
  '@angular/common': common,
  '@angular/common/http': http,
  '@angular/core': core,
  '@angular/core/rxjs-interop': interop,
  '@angular/forms': forms,
  '@angular/platform-browser': platform,
  '@angular/router': router,
  rxjs,
  'rxjs/operators': operators,
};
