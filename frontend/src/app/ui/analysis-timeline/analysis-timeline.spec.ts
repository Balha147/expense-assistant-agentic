import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AnalysisTimeline } from './analysis-timeline';

describe('AnalysisTimeline', () => {
  let component: AnalysisTimeline;
  let fixture: ComponentFixture<AnalysisTimeline>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AnalysisTimeline],
    }).compileComponents();

    fixture = TestBed.createComponent(AnalysisTimeline);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
