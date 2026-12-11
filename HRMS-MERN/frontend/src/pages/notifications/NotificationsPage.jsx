import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Bell, CheckCheck, ExternalLink, Megaphone, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatters';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Textarea } from '../../components/common/Textarea';

const FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'UNREAD', label: 'Unread' },
  { id: 'LEAVES', label: 'Leaves' },
  { id: 'PAYROLL', label: 'Payroll' },
  { id: 'SYSTEM', label: 'Announcements & System' },
];

function resolveLink(notif) {
  const model = notif.relatedEntity?.model;
  if (model === 'Leave') return '/leaves';
  if (model === 'Payroll') return '/payroll/slips';
  if (model === 'Attendance') return '/attendance';
  return null;
}

export function NotificationsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const {
    notifications,
    unreadCount,
    loading,
    markAsRead,
    markAllAsRead,
    deleteOne,
    postAnnouncement,
  } = useNotifications();

  const isAdmin = user?.role === 'ADMIN';
  const [filter, setFilter] = useState('ALL');
  const [announceOpen, setAnnounceOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm();

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (filter === 'UNREAD') return !n.isRead;
      if (filter === 'LEAVES') return n.type?.startsWith('LEAVE');
      if (filter === 'PAYROLL') return n.type?.startsWith('PAYROLL');
      if (filter === 'SYSTEM') return n.type === 'SYSTEM' || n.type === 'ATTENDANCE_ALERT';
      return true;
    });
  }, [notifications, filter]);

  const onPostAnnouncement = async (values) => {
    try {
      const res = await postAnnouncement(values);
      toast.success('Announcement sent', `Broadcasted to ${res.count} active user(s).`);
      reset();
      setAnnounceOpen(false);
    } catch (err) {
      toast.error('Failed to broadcast', err.message);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Real-time alerts for leave requests, approvals, payroll slips, and HR announcements.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <Button size="sm" icon={Megaphone} onClick={() => setAnnounceOpen(true)}>
              Post HR Announcement
            </Button>
          )}
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              icon={CheckCheck}
              onClick={async () => {
                await markAllAsRead();
                toast.success('All caught up', 'Marked all notifications as read.');
              }}
            >
              Mark all read ({unreadCount})
            </Button>
          )}
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              filter === f.id
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Feed */}
      <Card padding="p-0" className="overflow-hidden">
        {loading && notifications.length === 0 ? (
          <div className="space-y-3 p-5 animate-pulse">
            {[1, 2, 3].map((k) => (
              <div key={k} className="h-16 rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No notifications in this view"
            description="You are completely caught up on alerts and announcements."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((n) => {
              const link = resolveLink(n);
              return (
                <div
                  key={n._id}
                  className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between transition-colors ${
                    !n.isRead ? 'bg-indigo-50/35' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <span
                      className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                        !n.isRead ? 'bg-indigo-600' : 'bg-slate-200'
                      }`}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                        <Badge
                          label={(n.type || 'SYSTEM').replace(/_/g, ' ')}
                          variant={n.isRead ? 'neutral' : 'info'}
                          showDot={false}
                        />
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {formatDate(n.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {link && (
                      <Button
                        variant="outline"
                        size="xs"
                        icon={ExternalLink}
                        onClick={() => {
                          if (!n.isRead) markAsRead(n._id);
                          navigate(link);
                        }}
                      >
                        Open
                      </Button>
                    )}
                    {!n.isRead && (
                      <Button variant="ghost" size="xs" onClick={() => markAsRead(n._id)}>
                        Mark read
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteOne(n._id)}
                      aria-label="Delete notification"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {isAdmin && (
        <Modal
          isOpen={announceOpen}
          onClose={() => setAnnounceOpen(false)}
          title="Post HR Announcement"
          subtitle="Sends a live notification to every active employee"
        >
          <form onSubmit={handleSubmit(onPostAnnouncement)} className="space-y-4">
            <Input
              label="Title"
              required
              placeholder="e.g. Open Enrollment Reminder"
              error={errors.title?.message}
              {...register('title', { required: 'Title is required' })}
            />
            <Textarea
              label="Announcement Message"
              required
              rows={4}
              placeholder="Write details for the organization..."
              error={errors.message?.message}
              {...register('message', { required: 'Message is required' })}
            />
            <div className="flex justify-end gap-2.5">
              <Button variant="outline" onClick={() => setAnnounceOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" icon={Megaphone} loading={isSubmitting}>
                Publish Announcement
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
