// ============================================================
// supabase.js — ConcernTrack shared Supabase client
// ============================================================
// ⚠️  REPLACE THE TWO VALUES BELOW WITH YOUR OWN PROJECT CREDENTIALS
//     Dashboard → Settings → API
// ============================================================

const SUPABASE_URL = 'https://jjfmluwijpzvehsoxpdt.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpqZm1sdXdpanB6dmVoc294cGR0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY4NTI4MzksImV4cCI6MjA5MjQyODgzOX0.SI7KMaN2lz_qZA5Qk851uhCSqGq3a4m7EFl0xQ3b3qQ';

// ── Create global client (called "sb" throughout the app) ──
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
    }
});

// ── Role → page mapping ──
const ROLE_PAGES = {
    student: 'student.html',
    accounting: 'accounting.html',
    registrar: 'registrar.html',
    sasc: 'sasc.html',
    admin: 'admin.html'
};

// ── Avatar colours per role ──
const ROLE_STYLE = {
    student: { bg: 'rgba(26,162,96,0.2)', col: '#1AA260' },
    accounting: { bg: 'rgba(37,99,235,0.2)', col: '#3b82f6' },
    registrar: { bg: 'rgba(240,180,41,0.2)', col: '#d97706' },
    sasc: { bg: 'rgba(59,130,246,0.2)', col: '#2563eb' },
    admin: { bg: 'rgba(139,92,246,0.2)', col: '#7c3aed' }
};

// ── Helper: get current session + profile from DB ──
async function getCurrentProfile() {
    const { data: { session }, error: sErr } = await sb.auth.getSession();
    if (sErr || !session) return null;
    const { data: profile, error: pErr } = await sb
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();
    if (pErr || !profile) return null;
    // Block deactivated accounts
    if (profile.is_active === false) {
        sessionStorage.setItem('account_deactivated', '1');
        return null;
    }
    // Attach email from auth session
    profile.email = session.user.email;
    return profile;
}

// ── Helper: format initials ──
function makeIni(name) {
    if (!name) return '?';
    return name.trim().split(/\s+/).map(n => n[0]).join('').slice(0, 2).toUpperCase();
}

// ── Helper: get current session ──
async function getCurrentSession() {
    const { data: { session }, error } = await sb.auth.getSession();
    if (error || !session) return null;
    return session;
}

// ── Helper: get user profile by ID ──
async function getUserProfile(userId) {
    const { data: profile, error } = await sb
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
    if (error || !profile) return null;
    // Block deactivated accounts
    if (profile.is_active === false) {
        sessionStorage.setItem('account_deactivated', '1');
        return null;
    }
    // Attach email from auth session if available
    const session = await getCurrentSession();
    if (session && session.user.id === userId) {
        profile.email = session.user.email;
    }
    return profile;
}

// ── Helper: sign out user ──
async function signOutUser() {
    await sb.auth.signOut();
}

// ── Helper: format message timestamp ──
function formatMessageTime(isoString) {
    if (!isoString) return '';
    try {
        const date = new Date(isoString);
        return new Intl.DateTimeFormat('en-PH', {
            timeZone: 'Asia/Manila',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        }).format(date);
    } catch (e) {
        return '';
    }
}

// ── Helper: upload ticket photo to storage ──
async function uploadTicketPhoto(file, ticketId) {
    try {
        const ext = file.name.split('.').pop();
        const fileName = `${ticketId}-${Date.now()}.${ext}`;
        const { data, error } = await sb.storage
            .from('ticket-photos')
            .upload(`tickets/${fileName}`, file);
        
        if (error) return null;
        
        // Get public URL
        const { data: { publicUrl } } = sb.storage
            .from('ticket-photos')
            .getPublicUrl(`tickets/${fileName}`);
        
        return publicUrl;
    } catch (err) {
        console.error('Photo upload error:', err);
        return null;
    }
}

// ── Helper: create ticket attachment record ──
async function createAttachment(ticketId, photoUrl, userId) {
    try {
        const { data, error } = await sb
            .from('ticket_attachments')
            .insert({
                ticket_id: ticketId,
                photo_url: photoUrl,
                uploaded_by: userId
            });
        
        if (error) {
            console.error('Attachment creation error:', error);
            return false;
        }
        return true;
    } catch (err) {
        console.error('Attachment error:', err);
        return false;
    }
}

// ── Helper: get ticket attachments ──
async function getTicketAttachments(ticketId) {
    try {
        const { data, error } = await sb
            .from('ticket_attachments')
            .select('*')
            .eq('ticket_id', ticketId)
            .order('created_at', { ascending: true });
        
        if (error) return [];
        return data || [];
    } catch (err) {
        console.error('Fetch attachments error:', err);
        return [];
    }
}

// ── Helper: upload reply photo to storage ──
async function uploadReplyPhoto(file, replyId) {
    try {
        const ext = file.name.split('.').pop();
        const fileName = `${replyId}-${Date.now()}.${ext}`;
        const { data, error } = await sb.storage
            .from('ticket-photos')
            .upload(`replies/${fileName}`, file);
        
        if (error) return null;
        
        // Get public URL
        const { data: { publicUrl } } = sb.storage
            .from('ticket-photos')
            .getPublicUrl(`replies/${fileName}`);
        
        return publicUrl;
    } catch (err) {
        console.error('Reply photo upload error:', err);
        return null;
    }
}

// ── Helper: create reply attachment record ──
async function createReplyAttachment(replyId, photoUrl, userId) {
    try {
        const { data, error } = await sb
            .from('reply_attachments')
            .insert({
                reply_id: replyId,
                photo_url: photoUrl,
                uploaded_by: userId
            });
        
        if (error) {
            console.error('Reply attachment creation error:', error);
            return false;
        }
        return true;
    } catch (err) {
        console.error('Reply attachment error:', err);
        return false;
    }
}

// ── Helper: get reply attachments ──
async function getReplyAttachments(replyId) {
    try {
        const { data, error } = await sb
            .from('reply_attachments')
            .select('*')
            .eq('reply_id', replyId)
            .order('created_at', { ascending: true });
        
        if (error) return [];
        return data || [];
    } catch (err) {
        console.error('Fetch reply attachments error:', err);
        return [];
    }
}

// ── Database queries: Tickets ──
async function getStudentTickets(userId) {
    const { data, error } = await sb
        .from('tickets')
        .select('*')
        .eq('submitted_by', userId)
        .order('created_at', { ascending: false });
    if (error) {
        console.error('Error fetching student tickets:', error);
        return [];
    }
    return data || [];
}

// ── Database queries: Announcements ──
async function getAnnouncements(userRole = 'student') {
    const { data, error } = await sb
        .from('announcements')
        .select('*')
        .eq('draft', false)
        .order('created_at', { ascending: false });
    if (error) {
        console.error('Error fetching announcements:', error);
        return [];
    }
    
    // Filter by audience based on user role
    return (data || []).filter(ann => {
        const audience = ann.audience || 'All Users';
        if (audience === 'All Users') return true;
        if (userRole === 'student' && audience === 'Students Only') return true;
        if (userRole !== 'student' && audience === 'Staff Only') return true; // covers accounting, registrar, sasc, admin
        if (userRole === 'admin') return true; // Admin sees all regardless of audience
        return false;
    });
}

// ── Database queries: Ticket Management ──
async function createTicket(userId, studentName, dept, category, subject, details) {
    // Use a SECURITY DEFINER RPC to get the next ticket number.
    // We cannot query the tickets table directly because RLS restricts students
    // to only see their own tickets — a new student would always get 0 tickets
    // back, causing every submission to try TKT-001 (already taken).
    let ticketNum = 1;
    const { data: nextNumData, error: rpcError } = await sb.rpc('get_next_ticket_number');
    if (!rpcError && nextNumData != null) {
        ticketNum = nextNumData;
    }

    // Retry loop: if two submissions happen simultaneously and produce the same ID,
    // the second will hit a duplicate-key error (code 23505) and increment to the next slot.
    const MAX_RETRIES = 5;
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        const newId = 'TKT-' + String(ticketNum + attempt).padStart(3, '0');

        const { data, error } = await sb
            .from('tickets')
            .insert({
                id: newId,
                submitted_by: userId,
                student_name: studentName,
                dept,
                category,
                subject,
                details,
                status: 'Pending'
            })
            .select('*')
            .single();

        if (!error) return { success: true, data, ticketId: newId };

        // Only retry on duplicate primary key — any other error fails immediately
        if (error.code !== '23505') {
            console.error('Error creating ticket:', error);
            return { success: false, error: error.message };
        }

        console.warn(`Ticket ID ${newId} already exists, retrying with next number…`);
    }

    return { success: false, error: 'Unable to generate a unique ticket ID. Please try again.' };
}

async function getTicketWithReplies(ticketId) {
    // Fetch ticket — use maybeSingle() instead of single() so that RLS blocking
    // the direct tickets table query (nested subquery into profiles) returns null
    // gracefully instead of throwing a 406 PGRST116 error.
    const { data: ticket, error: ticketError } = await sb
        .from('tickets')
        .select('*')
        .eq('id', ticketId)
        .maybeSingle();
    
    if (ticketError || !ticket) {
        console.error('Error fetching ticket:', ticketError);
        return null;
    }
    
    // Fetch replies
    const { data: replies, error: repliesError } = await sb
        .from('ticket_replies')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true });
    
    if (repliesError) {
        console.error('Error fetching ticket replies:', repliesError);
        return ticket; // Return ticket without replies if there's an error
    }
    
    ticket.replies = replies || [];
    return ticket;
}

// ── Notifications ──
async function createNotification(userId, type, message, ticketId) {
    if (!userId) return;
    const { error } = await sb.from('notifications').insert({
        user_id: userId, type, message, ticket_id: ticketId, is_read: false
    });
    if (error) console.error('createNotification error:', error);
}

async function createNotificationsForDept(dept, type, message, ticketId) {
    if (!dept) return;
    const { error } = await sb.rpc('create_dept_notifications', {
        p_dept:      dept,
        p_type:      type,
        p_message:   message,
        p_ticket_id: ticketId
    });
    if (error) console.error('createNotificationsForDept rpc error:', error);
}

async function getNotifications(userId) {
    const { data, error } = await sb
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(20);
    return error ? [] : (data || []);
}

async function getUnreadCount(userId) {
    const { count, error } = await sb
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('is_read', false);
    return error ? 0 : (count || 0);
}

async function markNotificationRead(notifId) {
    await sb.from('notifications').update({ is_read: true }).eq('id', notifId);
}

async function markAllNotificationsRead(userId) {
    await sb.from('notifications').update({ is_read: true })
        .eq('user_id', userId).eq('is_read', false);
}
