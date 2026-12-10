import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-paginacion',
  standalone: true,
  templateUrl: './paginacion.html'
})
export class PaginacionComponent {
  @Input() paginaActual: number = 1;
  @Input() totalPaginas: number = 1;
  @Input() totalRegistros: number = 0;
  @Input() tamanoPagina: number = 10;
  @Input() opcionesTamano: number[] = [10, 25, 50];
  @Input() ariaLabel: string = 'Navegación de páginas';

  @Output() paginaCambiada = new EventEmitter<number>();
  @Output() tamanoPaginaCambiado = new EventEmitter<number>();

  get mostrarBarra(): boolean {
    const minOpcion = this.opcionesTamano.length > 0 ? this.opcionesTamano[0] : 10;
    return this.totalPaginas > 1 || this.totalRegistros > minOpcion;
  }

  get registroInicio(): number {
    if (this.totalRegistros === 0) return 0;
    return (this.paginaActual - 1) * this.tamanoPagina + 1;
  }

  get registroFin(): number {
    return Math.min(this.paginaActual * this.tamanoPagina, this.totalRegistros);
  }

  get paginasVisibles(): number[] {
    const total = this.totalPaginas;
    const actual = this.paginaActual;
    const max = 5;

    if (total <= max) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }

    let inicio = actual - 2;
    let fin = actual + 2;

    if (inicio < 1) {
      inicio = 1;
      fin = max;
    }

    if (fin > total) {
      fin = total;
      inicio = total - max + 1;
    }

    const paginas: number[] = [];
    for (let i = inicio; i <= fin; i++) {
      paginas.push(i);
    }
    return paginas;
  }

  irAPagina(pagina: number): void {
    if (pagina >= 1 && pagina <= this.totalPaginas && pagina !== this.paginaActual) {
      this.paginaCambiada.emit(pagina);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  alCambiarTamano(event: Event): void {
    const valor = Number((event.target as HTMLSelectElement).value);
    if (valor > 0 && valor !== this.tamanoPagina) {
      this.tamanoPaginaCambiado.emit(valor);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}
