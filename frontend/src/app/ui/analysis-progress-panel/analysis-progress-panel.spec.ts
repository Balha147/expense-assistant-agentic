import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AnalysisProgressPanel } from './analysis-progress-panel';

describe('AnalysisProgressPanel', () => {
  let component: AnalysisProgressPanel;
  let fixture: ComponentFixture<AnalysisProgressPanel>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AnalysisProgressPanel],
    }).compileComponents();

    fixture = TestBed.createComponent(AnalysisProgressPanel);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
