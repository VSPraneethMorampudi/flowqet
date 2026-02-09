import { useState, useEffect } from "react";
import { useApp } from "@/context/AppContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Filter, Download, RefreshCw, User, FileText, Shield, AlertCircle } from "lucide-react";
import { format, parseISO } from "date-fns";
import { apiService } from "@/lib/api";
import { toast } from "sonner";
import type { AuditLog, AuditActionType, AuditEntityType } from "@/types";

const actionTypeLabels: Record<AuditActionType, string> = {
  user_created: "User Created",
  user_updated: "User Updated",
  user_deleted: "User Deleted",
  user_deactivated: "User Deactivated",
  user_reactivated: "User Reactivated",
  user_suspended: "User Suspended",
  user_approved: "User Approved",
};

const actionTypeVariants: Record<AuditActionType, "default" | "secondary" | "destructive" | "outline"> = {
  user_created: "default",
  user_updated: "secondary",
  user_deleted: "destructive",
  user_deactivated: "destructive",
  user_reactivated: "default",
  user_suspended: "outline",
  user_approved: "default",
};

export default function Audit() {
  const { getCurrentUser, users } = useApp();
  const currentUser = getCurrentUser();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const limit = 50;

  // Filters
  const [actionTypeFilter, setActionTypeFilter] = useState<string>("all");
  const [entityTypeFilter, setEntityTypeFilter] = useState<string>("user");
  const [performedByFilter, setPerformedByFilter] = useState<string>("all");
  const [targetUserFilter, setTargetUserFilter] = useState<string>("all");
  const [startDate, setStartDate] = useState<Date | undefined>(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));
  const [endDate, setEndDate] = useState<Date | undefined>(new Date());

  // Check if user is Admin or Auditor
  if (!currentUser || (currentUser.role !== 'Admin' && currentUser.role !== 'Auditor')) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <Shield className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">Access Denied</h3>
              <p className="text-muted-foreground">
                Only Administrators and Auditors can view audit logs.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const loadAuditLogs = async () => {
    try {
      setLoading(true);
      const params: any = {
        entityType: entityTypeFilter,
        limit,
        offset,
      };

      if (actionTypeFilter !== "all") {
        params.actionType = actionTypeFilter;
      }

      if (performedByFilter !== "all") {
        params.performedBy = performedByFilter;
      }

      if (targetUserFilter !== "all") {
        params.targetUserId = targetUserFilter;
      }

      if (startDate) {
        params.startDate = format(startDate, 'yyyy-MM-dd');
      }

      if (endDate) {
        params.endDate = format(endDate, 'yyyy-MM-dd 23:59:59');
      }

      const data = await apiService.getAuditLogs(params);
      setLogs(data.logs);
      setTotal(data.total);
    } catch (error: any) {
      toast.error(error.message || "Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAuditLogs();
  }, [actionTypeFilter, entityTypeFilter, performedByFilter, targetUserFilter, startDate, endDate, offset]);

  const handleExport = () => {
    // Export audit logs to CSV
    const headers = ['Date', 'Action', 'Performed By', 'Target User', 'Reason', 'IP Address'];
    const rows = logs.map(log => [
      format(parseISO(log.createdAt), 'yyyy-MM-dd HH:mm:ss'),
      actionTypeLabels[log.actionType],
      log.performedByName,
      log.targetUserName || 'N/A',
      log.reason || 'N/A',
      log.ipAddress || 'N/A',
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit_logs_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getUserName = (userId: string) => {
    const user = users.find(u => u.id === userId);
    return user?.name || userId;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-semibold text-foreground">Audit Log</h2>
          <p className="text-sm md:text-base text-muted-foreground">
            Track all user management actions and system changes
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleExport} variant="outline" size="sm">
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
          <Button onClick={loadAuditLogs} variant="outline" size="sm">
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="w-5 h-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Action Type</Label>
              <Select value={actionTypeFilter} onValueChange={setActionTypeFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  {Object.entries(actionTypeLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Performed By</Label>
              <Select value={performedByFilter} onValueChange={setPerformedByFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Users</SelectItem>
                  {users.filter(u => u.status === 'active').map(user => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Target User</Label>
              <Select value={targetUserFilter} onValueChange={setTargetUserFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Users</SelectItem>
                  {users.map(user => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Entity Type</Label>
              <Select value={entityTypeFilter} onValueChange={setEntityTypeFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="project">Project</SelectItem>
                  <SelectItem value="ticket">Ticket</SelectItem>
                  <SelectItem value="team">Team</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Start Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start text-left font-normal">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={startDate}
                    onSelect={setStartDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>End Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start text-left font-normal">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {endDate ? format(endDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={endDate}
                    onSelect={setEndDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Audit Logs Table */}
      <Card>
        <CardHeader>
          <CardTitle>Audit Logs</CardTitle>
          <CardDescription>
            Showing {logs.length} of {total} records
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : logs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">No audit logs found</div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date & Time</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Performed By</TableHead>
                      <TableHead>Target User</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>Changes</TableHead>
                      <TableHead>IP Address</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell>
                          {format(parseISO(log.createdAt), "MMM dd, yyyy HH:mm:ss")}
                        </TableCell>
                        <TableCell>
                          <Badge variant={actionTypeVariants[log.actionType]}>
                            {actionTypeLabels[log.actionType]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <User className="w-4 h-4 text-muted-foreground" />
                            <span>{log.performedByName}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {log.targetUserName ? (
                            <div>
                              <div className="font-medium">{log.targetUserName}</div>
                              {log.targetUserEmail && (
                                <div className="text-xs text-muted-foreground">
                                  {log.targetUserEmail}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {log.reason ? (
                            <div className="max-w-xs">
                              <p className="text-sm">{log.reason}</p>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {log.changes && Object.keys(log.changes).length > 0 ? (
                            <Popover>
                              <PopoverTrigger asChild>
                                <Button variant="ghost" size="sm">
                                  <FileText className="w-4 h-4 mr-2" />
                                  View Changes
                                </Button>
                              </PopoverTrigger>
                              <PopoverContent className="w-96">
                                <div className="space-y-2">
                                  <h4 className="font-semibold">Changes</h4>
                                  <div className="space-y-1 text-sm">
                                    {Object.entries(log.changes).map(([key, value]: [string, any]) => (
                                      <div key={key} className="border-b pb-2">
                                        <div className="font-medium">{key}</div>
                                        {typeof value === 'object' && value !== null && 'old' in value && 'new' in value ? (
                                          <div className="text-muted-foreground">
                                            <div>Old: <span className="text-destructive">{String(value.old)}</span></div>
                                            <div>New: <span className="text-green-600">{String(value.new)}</span></div>
                                          </div>
                                        ) : (
                                          <div className="text-muted-foreground">{String(value)}</div>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </PopoverContent>
                            </Popover>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="text-xs font-mono text-muted-foreground">
                            {log.ipAddress || '—'}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between mt-4">
                <div className="text-sm text-muted-foreground">
                  Showing {offset + 1} to {Math.min(offset + limit, total)} of {total} records
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setOffset(Math.max(0, offset - limit))}
                    disabled={offset === 0}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setOffset(offset + limit)}
                    disabled={offset + limit >= total}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

