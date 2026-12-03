import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
  computed,
  linkedSignal,
  effect,
} from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { Dog, NewDog, loadBones, saveBones } from './dog';
import { DogCard } from './dog-card';
import { RegisterForm } from './register-form';
import { SearchBox } from './search-box';
import { toSignal } from '@angular/core/rxjs-interop';
import { DogService } from './dog-service';

@Component({
  selector: 'app-root',
  imports: [DogCard, RegisterForm, SearchBox],
  template: `
    <header>
      <h1>🐾 Le Chenil</h1>
      <span class="stat">🦴 {{ totalBones() }} os donnés</span>
      <button class="primary" (click)="dialog.showModal()">+ Inscrire un bouvier</button>
    </header>
    @if (dogs.isLoading()) {
      <p class="loading">🐕 Le chenil se réveille…</p>
    }
    <p class="card spotlight">
      🌟 Chien du jour : <b>{{ dogOfTheDay()?.name }}</b>
    </p>

    <app-search-box [(query)]="query" />

    <section class="grid">
      @for (dog of visible(); track dog.id) {
        <app-dog-card
          [dog]="dog"
          [bones]="bones()[dog.id] ?? 0"
          [class.leader]="dog.id === leaderId()"
          (bone)="giveBone(dog)"
        />
      }
    </section>

    <dialog #dialog class="card">
      <button class="close" (click)="dialog.close()">×</button>
      <app-register-form (registered)="register($event); dialog.close()" />
    </dialog>

    @if (toast) {
      <p class="toast">{{ toast }}</p>
    }
  `,
})
export class App implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly service = inject(DogService);

  protected dogs = this.service.getDogs();
  protected newcomers = signal<Dog[]>([]);
  protected query = signal<string>('');
  protected bones = signal(loadBones());
  protected spotlight = linkedSignal({ source: () => this.visible(), computation: () => 0 });
  protected toast = '';

  constructor() {
    effect(() => saveBones(this.bones()));
  }

  ngOnInit(): void {
    setInterval(() => this.spotlight.update((v) => v + 1), 3000);
  }
  protected readonly visible = computed(() =>
    [...this.newcomers(), ...this.dogs.value()].filter((dog) =>
      dog.name.toLowerCase().includes(this.query().toLowerCase()),
    ),
  );

  protected readonly totalBones = computed(() =>
    Object.values(this.bones()).reduce((sum, n) => sum + n, 0),
  );

  protected readonly leaderId = computed(() => {
    const [leader] = Object.entries(this.bones()).sort(([, a], [, b]) => b - a);
    return leader ? Number(leader[0]) : undefined;
  });

  protected dogOfTheDay(): Dog | undefined {
    return this.visible()[this.spotlight() % this.visible().length];
  }

  protected giveBone(dog: Dog): void {
    this.bones.update((bones) => ({ ...bones, [dog.id]: (bones[dog.id] ?? 0) + 1 }));
  }

  protected register(dog: NewDog): void {
    this.newcomers.update((newcomers) => [
      { ...dog, id: Date.now(), coat: 'noir', age: 1, trait: 'Tout nouveau au chenil.' },
      ...newcomers,
    ]);
    this.toast = `Bienvenue ${dog.name} !`;
    setTimeout(() => (this.toast = ''), 2500);
  }
}
