import { Service } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { Dog } from './dog';

@Service()
export class DogService {
  getDogs() {
    return httpResource<Dog[]>(() => '/data/dogs.json', { defaultValue: [] });
  }
}
