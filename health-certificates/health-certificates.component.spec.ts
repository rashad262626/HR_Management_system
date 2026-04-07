import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HealthCertificatesComponent } from './health-certificates.component';

describe('HealthCertificatesComponent', () => {
  let component: HealthCertificatesComponent;
  let fixture: ComponentFixture<HealthCertificatesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [HealthCertificatesComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HealthCertificatesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
