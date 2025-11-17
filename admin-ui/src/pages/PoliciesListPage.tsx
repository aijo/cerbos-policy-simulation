import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Switch } from '../components/ui/switch';
import { Checkbox } from '../components/ui/checkbox';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { useToast } from '../components/ui/use-toast';
import { cn } from '../lib/utils';
import { PolicyKind, PolicyStatus, PolicySummary, STATUS_VARIANT } from '../types/policy';

const kindOptions: { value: PolicyKind | 'all'; label: string }[] = [
  { value: 'all', label: 'All kinds' },
  { value: 'resource', label: 'Resource' },
  { value: 'principal', label: 'Principal' },
  { value: 'derived_roles', label: 'Derived roles' },
  { value: 'schema', label: 'Schema' },
];

export const PoliciesListPage: React.FC = () => {
  const navigate = useNavigate();
  const { push } = useToast();

  const [policies, setPolicies] = React.useState<PolicySummary[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [selectedKind, setSelectedKind] = React.useState<PolicyKind | 'all'>('all');
  const [showOnlyActive, setShowOnlyActive] = React.useState(false);
  const [statusFilter, setStatusFilter] = React.useState<Record<PolicyStatus, boolean>>({
    draft: true,
    active: true,
    disabled: true,
    archived: false,
  });

  const toggleStatusFilter = (status: PolicyStatus) => {
    setStatusFilter((prev) => ({ ...prev, [status]: !prev[status] }));
  };

  const fetchPolicies = React.useCallback(async () => {
    setLoading(true);
    try {
      const url = selectedKind === 'all' ? '/api/policies' : `/api/policies?kind=${selectedKind}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to load policies');
      const data: PolicySummary[] = await res.json();
      setPolicies(data);
    } catch (err: any) {
      console.error(err);
      push({
        variant: 'destructive',
        title: 'Failed to load policies',
        description: err.message ?? 'Unexpected error',
      });
    } finally {
      setLoading(false);
    }
  }, [selectedKind, push]);

  React.useEffect(() => {
    fetchPolicies();
  }, [fetchPolicies]);

  const filteredPolicies = React.useMemo(() => {
    return policies.filter((p) => {
      if (showOnlyActive) {
        return p.latestStatus === 'active';
      }
      if (!p.latestStatus) {
        return true;
      }
      return statusFilter[p.latestStatus];
    });
  }, [policies, showOnlyActive, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Policies</h2>
          <p className="text-xs text-muted-foreground">
            Browse policies and open details in a dedicated view.
          </p>
        </div>
        <Button size="sm" onClick={() => navigate('/policies/new')}>
          New policy
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <Label htmlFor="show-active" className="flex items-center gap-2">
          <Switch
            id="show-active"
            checked={showOnlyActive}
            onCheckedChange={(v) => setShowOnlyActive(!!v)}
          />
          Show only active
        </Label>
        <div className="flex flex-wrap gap-3">
          <div className="flex flex-wrap gap-2 text-[11px]">
            {(['draft', 'active', 'disabled', 'archived'] as PolicyStatus[]).map((status) => (
              <div key={status} className="flex items-center gap-1">
                <Checkbox
                  id={`status-${status}`}
                  checked={statusFilter[status]}
                  onCheckedChange={() => toggleStatusFilter(status)}
                />
                <Label htmlFor={`status-${status}`} className="capitalize">
                  {status}
                </Label>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-muted-foreground">Kind</span>
            <Select
              value={selectedKind}
              onValueChange={(value) => setSelectedKind(value as PolicyKind | 'all')}
            >
              <SelectTrigger className="h-7 w-[160px] text-[11px]">
                <SelectValue placeholder="All kinds" />
              </SelectTrigger>
              <SelectContent>
                {kindOptions.map((k) => (
                  <SelectItem key={k.value} value={k.value}>
                    {k.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <Card className="flex flex-col overflow-hidden">
        <CardHeader className="py-3">
          <CardTitle className="text-sm">Policy list</CardTitle>
          <CardDescription className="text-xs">
            Click a row to see details and manage versions.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex-1 overflow-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Kind</TableHead>
                <TableHead>Latest</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-6 text-center text-xs text-muted-foreground">
                    Loading policies...
                  </TableCell>
                </TableRow>
              ) : filteredPolicies.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-6 text-center text-xs text-muted-foreground">
                    No policies found.
                  </TableCell>
                </TableRow>
              ) : (
                filteredPolicies.map((p) => (
                  <TableRow
                    key={p.id}
                    className="cursor-pointer"
                    onClick={() => navigate(`/policies/${p.id}`)}
                  >
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="capitalize">{p.kind.replace('_', ' ')}</TableCell>
                    <TableCell>{p.latestVersion}</TableCell>
                    <TableCell>
                      {p.latestStatus && (
                        <Badge variant={STATUS_VARIANT[p.latestStatus] || 'secondary'}>
                          {p.latestStatus}
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default PoliciesListPage;

