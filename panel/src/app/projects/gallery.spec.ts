import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ProjectImage } from '../core/models';
import { Gallery } from './gallery';

const image = (id: number): ProjectImage => ({
  id, project: 1, url: `/media/${id}.webp`, width: 1440, height: 960, alt: `Captura ${id}`, caption: '', order: id,
});

async function render() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(Gallery);
  fixture.componentRef.setInput('project', 1);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/admin/images/?project=1').flush([image(1), image(2)]);
  await fixture.whenStable();
  fixture.detectChanges();
  const page = fixture.nativeElement as HTMLElement;

  const choose = (position: number) => {
    const input = page.querySelector<HTMLInputElement>('input[type="file"][hidden]')!;
    input.click = () => undefined;
    page.querySelector<HTMLButtonElement>(`button[aria-label="Reemplazar imagen ${position}"]`)!.click();
    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['x'], 'nueva.png', { type: 'image/png' })] });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    http.match('/api/admin/publish/?pending_only=1').forEach((request) => request.flush({ pending: true }));
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    fixture.detectChanges();
  };
  return { page, http, choose, settle };
}

it('reemplaza solo la imagen elegida y mantiene su lugar en la lista', async () => {
  const { page, http, choose, settle } = await render();
  choose(2);
  const request = http.expectOne({ method: 'PATCH', url: '/api/admin/images/2/' });
  expect([...(request.request.body as FormData).keys()]).toEqual(['image']);
  expect(page.querySelector('button[aria-label="Subiendo… imagen 2"]')?.textContent).toContain('Subiendo…');
  expect(page.querySelector('[role="status"]')?.textContent).toBe('Subiendo imagen…');

  request.flush({ ...image(2), url: '/media/nueva.webp' });
  await settle();

  expect(Array.from(page.querySelectorAll('li img'), (img) => img.getAttribute('src'))).toEqual(['/media/1.webp', '/media/nueva.webp']);
  expect(page.querySelector('[role="status"]')?.textContent).toContain('Imagen reemplazada');
  expect(page.querySelector('.result')?.closest('li')?.textContent).toContain('Captura 2');
});

it('muestra el error en la fila y conserva la imagen anterior', async () => {
  const { page, http, choose, settle } = await render();
  choose(1);
  http.expectOne('/api/admin/images/1/').flush({ image: ['La imagen pesa más de 10 MB.'] }, { status: 400, statusText: 'Bad Request' });
  await settle();

  expect(page.querySelector('[role="alert"]')?.textContent).toContain('La imagen pesa más de 10 MB.');
  expect(page.querySelector('li img')?.getAttribute('src')).toBe('/media/1.webp');
  expect(page.querySelector<HTMLButtonElement>('button[aria-label="Reemplazar imagen 1"]')?.disabled).toBe(false);
});
