import { Component, ChangeDetectorRef, OnDestroy, OnInit, inject } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-recuperar-contrasena',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './recuperar-contrasena.html'
})
export class RecuperarContrasenaComponent implements OnInit, OnDestroy {
  paso: 1 | 2 = 1;
  cargando = false;
  reenviando = false;
  mostrarNuevaPassword = false;
  mostrarConfirmarPassword = false;
  segundosReenvio = 0;
  correoObjetivo = '';

  formSolicitud: FormGroup;
  formRestablecer: FormGroup;

  private cdr = inject(ChangeDetectorRef);
  private intervaloReenvio: ReturnType<typeof setInterval> | null = null;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.formSolicitud = this.fb.group({
      email: ['', [Validators.required]]
    });

    this.formRestablecer = this.fb.group(
      {
        codigo: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
        nuevaPassword: ['', [Validators.required, Validators.minLength(6), Validators.pattern(/.*\d.*/)]],
        confirmarPassword: ['', [Validators.required]]
      },
      { validators: this.validarPasswordsIguales }
    );
  }

  ngOnInit(): void {
    const emailParam = this.route.snapshot.queryParamMap.get('email')?.trim() || '';
    const codigoParam = this.route.snapshot.queryParamMap.get('codigo')?.trim() || '';
    const emailDesdeLogin = typeof history.state?.email === 'string' ? history.state.email.trim() : '';

    const emailInicial = emailParam || emailDesdeLogin;
    if (emailInicial) {
      this.correoObjetivo = emailInicial;
      this.formSolicitud.patchValue({ email: emailInicial });
    }

    if (emailParam && /^\d{6}$/.test(codigoParam)) {
      this.formRestablecer.patchValue({ codigo: codigoParam });
      this.paso = 2;

      // Limpiamos los parámetros sensibles de la URL una vez cargados en el formulario
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {},
        replaceUrl: true
      });
    }
  }

  ngOnDestroy(): void {
    this.detenerTemporizador();
  }

  private validarPasswordsIguales(group: AbstractControl): ValidationErrors | null {
    const nueva = group.get('nuevaPassword')?.value;
    const confirmar = group.get('confirmarPassword')?.value;
    if (!nueva || !confirmar) {
      return null;
    }
    return nueva === confirmar ? null : { passwordsNoCoinciden: true };
  }

  private normalizarCorreo(rawEmail: string): string {
    const limpio = rawEmail.trim();
    return limpio.includes('@') ? limpio : `${limpio}@piscineros.cl`;
  }

  solicitarCodigo(): void {
    if (this.formSolicitud.invalid) {
      return;
    }

    this.cargando = true;
    const email = this.normalizarCorreo(this.formSolicitud.value.email);

    this.authService.solicitarCodigoRecuperacion(email).subscribe({
      next: (res) => {
        this.cargando = false;
        this.correoObjetivo = email;
        this.paso = 2;
        this.iniciarTemporizadorReenvio(60);
        this.cdr.detectChanges();

        Swal.fire({
          icon: 'info',
          title: 'Revisa tu correo',
          text: res?.mensaje || 'Si el correo está registrado, recibirás un código de verificación en los próximos minutos.'
        });
      },
      error: (err) => {
        this.cargando = false;
        this.cdr.detectChanges();
        this.mostrarErrorHttp(err, 'No se pudo procesar la solicitud. Intenta nuevamente.');
      }
    });
  }

  reenviarCodigo(): void {
    if (!this.correoObjetivo || this.segundosReenvio > 0 || this.reenviando) {
      return;
    }

    this.reenviando = true;
    this.authService.solicitarCodigoRecuperacion(this.correoObjetivo).subscribe({
      next: (res) => {
        this.reenviando = false;
        this.iniciarTemporizadorReenvio(60);
        this.cdr.detectChanges();

        Swal.fire({
          icon: 'info',
          title: 'Código reenviado',
          text: res?.mensaje || 'Si el correo está registrado, enviamos un nuevo código de verificación.'
        });
      },
      error: (err) => {
        this.reenviando = false;
        this.cdr.detectChanges();
        this.mostrarErrorHttp(err, 'No se pudo reenviar el código. Intenta nuevamente.');
      }
    });
  }

  restablecerContrasena(): void {
    if (this.formRestablecer.invalid || !this.correoObjetivo) {
      return;
    }

    this.cargando = true;
    const { codigo, nuevaPassword } = this.formRestablecer.value;

    this.authService
      .restablecerContrasena({
        email: this.correoObjetivo,
        codigo: codigo.trim(),
        nuevaPassword
      })
      .subscribe({
        next: (res) => {
          this.cargando = false;
          this.cdr.detectChanges();

          Swal.fire({
            icon: 'success',
            title: 'Contraseña actualizada',
            text: res?.mensaje || 'Tu contraseña ha sido restablecida correctamente. Ahora puedes iniciar sesión.'
          }).then(() => {
            this.router.navigate(['/login']);
          });
        },
        error: (err) => {
          this.cargando = false;
          this.cdr.detectChanges();
          this.mostrarErrorHttp(err, 'El código es inválido o ha expirado.');
        }
      });
  }

  volverAPaso1(): void {
    this.paso = 1;
    this.formRestablecer.reset();
    this.detenerTemporizador();
  }

  private iniciarTemporizadorReenvio(segundos: number): void {
    this.detenerTemporizador();
    this.segundosReenvio = segundos;
    this.intervaloReenvio = setInterval(() => {
      this.segundosReenvio--;
      if (this.segundosReenvio <= 0) {
        this.detenerTemporizador();
      }
      this.cdr.detectChanges();
    }, 1000);
  }

  private detenerTemporizador(): void {
    if (this.intervaloReenvio !== null) {
      clearInterval(this.intervaloReenvio);
      this.intervaloReenvio = null;
    }
    this.segundosReenvio = 0;
  }

  private mostrarErrorHttp(err: any, mensajePorDefecto: string): void {
    if (err.status === 429) {
      Swal.fire({
        icon: 'warning',
        title: 'Demasiados Intentos',
        text: err.error?.mensaje || 'Has superado el límite de solicitudes permitidas. Por favor, espera unos minutos antes de volver a intentar.'
      });
      return;
    }

    Swal.fire({
      icon: 'error',
      title: 'Error',
      text: err.error?.mensaje || mensajePorDefecto
    });
  }
}
