import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ExitPermitsComponent } from './exit-permits.component';

describe('ExitPermitsComponent', () => {
  let component: ExitPermitsComponent;
  let fixture: ComponentFixture<ExitPermitsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ExitPermitsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ExitPermitsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
