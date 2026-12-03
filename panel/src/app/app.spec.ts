import { HttpErrorResponse } from '@angular/common/http';
import { errorsOf, formError } from './core/api';
import { lines, slugify } from './core/models';

describe('slugify', () => {
  it('quita tildes y signos', () => {
    expect(slugify('Predicción de fallas: línea 1')).toBe('prediccion-de-fallas-linea-1');
  });
});

describe('lines', () => {
  it('descarta líneas vacías y espacios', () => {
    expect(lines(' Uno \n\n  Dos\n ')).toEqual(['Uno', 'Dos']);
  });
});

describe('errorsOf', () => {
  it('aplana errores anidados de DRF', () => {
    const error = new HttpErrorResponse({ status: 400, error: { options: [{ label: ['Requerido.'] }, {}] } });
    expect(errorsOf(error)).toEqual({ options: ['Requerido.'] });
  });

  it('explica la falta de conexión', () => {
    const error = new HttpErrorResponse({ status: 0 });
    expect(formError(errorsOf(error))).toContain('conexión');
  });

  it('traduce el límite de intentos de DRF', () => {
    const error = new HttpErrorResponse({ status: 429, error: { detail: 'Request was throttled. Expected available in 60 seconds.' } });
    expect(formError(errorsOf(error))).toContain('Espera un minuto');
  });
});
