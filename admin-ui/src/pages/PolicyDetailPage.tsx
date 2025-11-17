import * as React from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { useToast } from '../components/ui/use-toast';
import { PolicyDetail, PolicyVersion, STATUS_VARIANT } from '../types/policy';

const PolicyDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { push } = useToast();

  const [policy, setPolicy] = React.useState<PolicyDetail | null>(null);
  const [loading, setLoading] = React.useState(true);

  const fetchPolicy = React.useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/policies/${id}`);
      if (!res.ok) throw new Error('Failed to load policy detail');
      const data: PolicyDetail = await res.json();
      setPolicy(data);
    } catch (err: any) {
      console.error(err);
      push({ variant: 'destructive', title: 'Error', description: err.message });
    } finally {
      setLoading(false);
    }
  }, [id, push]);

  React.useEffect(() => {
    fetchPolicy();
  }, [fetchPolicy]);

  const handleActivateVersion = async (versionId: string) => {
    if (!id) return;
    try {
      const res = await fetch(`/api/policies/${id}/versions/${versionId}/activate`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Activation failed');
      push({ title: 'Version activated', description: 'Policy version was deployed to Cerbos.' });
      fetchPolicy();
    } catch (err: any) {
      console.error(err);
      push({ variant: 'destructive', title: 'Activation failed', description: err.message });
    }
  };

  const latest: PolicyVersion | undefined = policy?.versions[0];

  return (
    <div className="space-y-4">
      <nav className="text-xs text-muted-foreground">
        <Link to="/policies" className="hover:underline">
          Policies
        </Link>
        <span className="mx-1">/</span>
        <span className="font-medium">{policy?.name || 'Policy'}</span>
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <h2 className="text-base font-semibold">{policy?.name || 'Policy details'}</h2>
          <p className="text-xs text-muted-foreground">
            {policy?.kind && <span className="capitalize">{policy.kind.replace('_', ' ')} policy.</span>}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate('/policies')}>
            Back to policies
          </Button>
          {id && (
            <Button size="sm" onClick={() => navigate(`/policies/${id}/new-version`)}>
              New version
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-muted-foreground">Loading policy details...</p>
      ) : !policy ? (
        <p className="text-xs text-destructive">Policy not found.</p>
      ) : (
        <div className="space-y-4">
          {policy.description && (
            <p className="text-xs text-muted-foreground">{policy.description}</p>
          )}

          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-sm">Versions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {policy.versions.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between rounded-md border px-2 py-1 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{v.version}</span>
                      {v.scope && (
                        <span className="text-[11px] text-muted-foreground">({v.scope})</span>
                      )}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {new Date(v.createdAt).toLocaleString()} — {v.status}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={STATUS_VARIANT[v.status] || 'secondary'}>{v.status}</Badge>
                    {v.status !== 'active' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleActivateVersion(v.id)}
                      >
                        Activate
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {latest && (
            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-sm">Latest definition</CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="max-h-[480px] overflow-auto rounded-md bg-muted p-2 text-[11px]">
                  {JSON.stringify(latest.definition, null, 2)}
                </pre>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};

export default PolicyDetailPage;

