import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Clock } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';

const FEATURES: Record<string, { title: string; description: string }> = {
  alternatives: { title: 'Alternatives A/B/C', description: 'Compare multiple resolution candidates side by side with detailed blast radius analysis.' },
  'what-if': { title: 'What-If Sandbox', description: 'Simulate hypothetical timetable changes before committing to a candidate.' },
  approval: { title: 'Approval Workflow', description: 'Submit candidates for registrar approval with full audit trail.' },
  history: { title: 'History & Undo', description: 'View applied changes and revert if needed.' },
  notifications: { title: 'Notifications', description: 'Receive alerts when conflicts are detected or candidates are ready.' },
};

export function ComingSoonPage() {
  const { feature } = useParams();
  const info = (feature ? FEATURES[feature] : undefined) ?? FEATURES['alternatives']!;

  return (
    <div className="p-12 text-center max-w-2xl mx-auto">
      <div className="inline-flex items-center gap-2 p-3 rounded-full bg-[#F5E6D0] border border-[#D97706] text-[#92400E] mb-6">
        <Clock className="h-5 w-5" />
        <Badge variant="locked" className="text-[10px] px-2 py-0.5">Coming in Spring</Badge>
      </div>
      <div className="flex items-center justify-center gap-2 mb-8">
        <AlertTriangle className="h-8 w-8 text-[#D9770E]" />
        <h1 className="text-3xl font-bold">{info.title}</h1>
      </div>
      <p className="text-muted-foreground text-lg mb-8">{info.description}</p>
      <div className="flex justify-center">
        <Card className="p-6 bg-muted/50 border border-border">
          <div className="flex flex-col items-center gap-4">
            <span className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Not available in MVP
            </span>
            <p className="text-sm text-muted-foreground">
              This feature is planned for the Spring release. Check back soon!
            </p>
            <Button variant="outline" asChild>
              <Link to="/incidents">Back to Dashboard</Link>
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}