import { httpResource } from '@angular/common/http';
import { Dog } from './dog';
import { Injectable, Service } from '@angular/core';

@Service()
export class DogService {
  getDogs(){
    return httpResource<Dog[]>(() =>'/data/dogs.json',{defaultValue:[]});
  }
}
