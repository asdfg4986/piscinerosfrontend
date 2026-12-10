import { Component, ChangeDetectorRef, OnDestroy, OnInit, inject } from '@angular/core';
import { NavigationEnd, Router, RouterModule, RouterOutlet } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { AuthService } from './services/auth';
import { TecnicoService } from './services/tecnico';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterModule],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App implements OnInit, OnDestroy {
  authService = inject(AuthService);
  router = inject(Router);
  private tecnicoService = inject(TecnicoService);
  private cdr = inject(ChangeDetectorRef);

  menuAbierto = false;
  esTecnicoExterno = false;
  private tecnicoVerificadoId: number | null = null;
  private navSub?: Subscription;

  ngOnInit(): void {
    this.sincronizarPermisos();

    this.navSub = this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => {
        this.menuAbierto = false;
        this.sincronizarPermisos();
      });
  }

  ngOnDestroy(): void {
    this.navSub?.unsubscribe();
  }

  get mostrarClientes(): boolean {
    return this.authService.esAdministrador() || this.esTecnicoExterno;
  }

  toggleMenu(): void {
    this.menuAbierto = !this.menuAbierto;
  }

  cerrarMenu(): void {
    this.menuAbierto = false;
  }

  cerrarSesion(): void {
    this.menuAbierto = false;
    this.esTecnicoExterno = false;
    this.tecnicoVerificadoId = null;
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  private sincronizarPermisos(): void {
    if (!this.authService.estaAutenticado() || this.authService.esAdministrador()) {
      this.esTecnicoExterno = false;
      this.tecnicoVerificadoId = null;
      return;
    }

    const tecnicoId = this.authService.obtenerTecnicoId();
    if (!tecnicoId || this.tecnicoVerificadoId === tecnicoId) {
      return;
    }

    this.tecnicoVerificadoId = tecnicoId;
    this.tecnicoService.getTecnico(tecnicoId).subscribe({
      next: (tecnico) => {
        this.esTecnicoExterno = !!tecnico?.esExterno;
        this.cdr.detectChanges();
      },
      error: () => {
        this.esTecnicoExterno = false;
      }
    });
  }
}
