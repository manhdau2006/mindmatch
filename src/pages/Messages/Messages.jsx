import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Send, AlertCircle, RotateCw, Star, Flag, CheckCircle2 } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import './Messages.css';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, formatChatTime, formatMessageTime } from '../../lib/chatApi';
import { AccountBannedCard, LoginRequiredCard, SessionStatusCard } from '../../components/AuthStateCard';
import ReportModal from '../../components/ReportModal';
import ReviewModal from '../../components/ReviewModal';
import TutorReviewsModal from '../../components/TutorReviewsPanel';
import useChat from './useChat';

const DEV_DEFAULT_USER_ID = 1;

function Avatar({ user, size = 48 }) {
  const [broken, setBroken] = useState(false);
  if (user.avatar && !broken) {
    return (
      <img
        src={user.avatar}
        alt={user.name}
        className="avatar-img"
        style={{ width: size, height: size }}
        onError={() => setBroken(true)}
      />
    );
  }
  return (
    <div className="avatar-img avatar-fallback" style={{ width: size, height: size }}>
      {(user.name || '?').trim().charAt(0).toUpperCase()}
    </div>
  );
}

function partnerStatusText(partner) {
  if (partner.isOnline) return 'Đang hoạt động';
  if (partner.lastActiveAt) return `Hoạt động ${formatChatTime(partner.lastActiveAt)}`;
  return 'Không trực tuyến';
}

export default function Messages() {
  const { currentUser } = useAuth();
  const { search } = useLocation();
  const demo = import.meta.env.DEV && import.meta.env.VITE_BOOKING_DEMO === 'true';
  const requested = new URLSearchParams(search).get('as');
  const demoId = demo || (import.meta.env.DEV && !currentUser && requested)
    ? Number(requested) || DEV_DEFAULT_USER_ID : null;
  if (!demoId && !currentUser) return <LoginRequiredCard />;
  return <ChatSession key={demoId ? `demo:${demoId}` : `firebase:${currentUser.uid}`}
    demoId={demoId} user={currentUser} />;
}

function ChatSession({ demoId, user }) {
  const [identity, setIdentity] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const auth = useMemo(() => demoId
    ? { userId: demoId }
    : { getToken: () => user.getIdToken() }, [demoId, user]);

  useEffect(() => {
    let active = true;
    setError('');
    apiFetch('/api/conversations/me', { auth })
      .then((me) => { if (active) setIdentity(me); })
      .catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [auth, attempt]);

  if (!identity) {
    return (
      <SessionStatusCard
        error={error}
        onRetry={() => {
          setError('');
          setAttempt((n) => n + 1);
        }}
      />
    );
  }
  return <ChatView auth={auth} myId={identity.id} myRole={identity.role} />;
}

function ChatView({ auth, myId, myRole }) {
  const {
    conversations,
    messages,
    activeConversation,
    isPartnerTyping,
    selectedId,
    status,
    error,
    bannedReason,
    loadingList,
    openConversation,
    sendMessage,
    retryMessage,
    setTyping,
    dismissError,
  } = useChat(auth, myId);

  const [inputMessage, setInputMessage] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewsListOpen, setReviewsListOpen] = useState(false);
  const [eligibleBookings, setEligibleBookings] = useState([]);
  const [reviewRefreshKey, setReviewRefreshKey] = useState(0);
  const [notice, setNotice] = useState('');
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  const location = useLocation();
  const handled = useRef(null);
  const [missingChat, setMissingChat] = useState(false);
  useEffect(() => {
    if (loadingList || bannedReason || handled.current === location.key) return;
    const params = new URLSearchParams(location.search);
    const id = params.get('conversationId');
    const partnerId = params.get('partnerId');
    if (!id && !partnerId) return;
    // Only open IDs returned by the signed-in user's conversation list.
    const target = id
      ? conversations.find(c => String(c.id) === id)
      : conversations.find(c => c.status !== 'closed' && c.partner?.id != null &&
          String(c.partner.id) === partnerId);
    if (!target && error) return;
    handled.current = location.key;
    setMissingChat(!target);
    if (target) openConversation(target.id);
  }, [location.key, location.search, loadingList, bannedReason, conversations, error, openConversation]);

  const partner = activeConversation?.partner;
  const partnerIsTutor = partner?.role === 'tutor';
  const canCheckReview = myRole === 'student' && partnerIsTutor && !!partner?.id;

  useEffect(() => {
    setEligibleBookings([]);
    if (!canCheckReview) return;
    let active = true;
    apiFetch(`/api/reviews/eligible?tutorId=${partner.id}`, { auth })
      .then((list) => {
        if (active && Array.isArray(list)) setEligibleBookings(list);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [auth, canCheckReview, partner?.id, reviewRefreshKey]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages?.length, isPartnerTyping, selectedId]);

  const isClosed = activeConversation?.status === 'closed';

  // Tin cuối của mình đã được đọc -> hiện "Đã xem"
  const lastSeenId = useMemo(() => {
    const mine = (messages || []).filter((m) => m.senderId === myId && !m.status);
    const last = mine[mine.length - 1];
    return last?.isRead ? last.id : null;
  }, [messages, myId]);

  const handleSendMessage = () => {
    if (!inputMessage.trim() || isClosed) return;
    sendMessage(inputMessage);
    setInputMessage('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    // isComposing: bộ gõ tiếng Việt đang ghép dấu, Enter lúc này không phải là gửi
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  if (bannedReason) {
    return <AccountBannedCard message={bannedReason} />;
  }

  return (
    <div className="chat-container">
      <div className={`chat-sidebar ${selectedId ? 'mobile-hidden' : ''}`}>
        <div className="chat-sidebar-header">
          <span>Đoạn chat</span>
          {status !== 'connected' && (
            <span className={`connection-pill ${status}`}>
              {status === 'error' ? 'Mất kết nối' : 'Đang kết nối...'}
            </span>
          )}
        </div>

        <div className="conversation-list">
          {missingChat && <p role="status" className="chat-empty-text">Không tìm thấy cuộc trò chuyện. Hãy chọn từ danh sách.</p>}
          {loadingList && <p className="chat-empty-text">Đang tải...</p>}
          {!loadingList && conversations.length === 0 && (
            <p className="chat-empty-text">
              Chưa có cuộc trò chuyện nào. Khi bạn và gia sư Match thành công, đoạn chat sẽ xuất hiện ở đây.
            </p>
          )}

          {conversations.map((conv) => (
            <div
              key={conv.id}
              onClick={() => { setMissingChat(false); openConversation(conv.id); }}
              className={`conversation-item ${selectedId === conv.id ? 'active' : ''}`}
            >
              <div className="avatar-box">
                <Avatar user={conv.partner} />
                {conv.partner.isOnline && <span className="online-dot"></span>}
              </div>

              <div className="conversation-info">
                <div className="conversation-top">
                  <span className="user-name">{conv.partner.name}</span>
                  <span className="chat-time">{formatChatTime(conv.lastMessage?.createdAt)}</span>
                </div>
                <p className={`last-message ${conv.unreadCount > 0 ? 'unread' : ''}`}>
                  {conv.lastMessage
                    ? `${conv.lastMessage.senderId === myId ? 'Bạn: ' : ''}${conv.lastMessage.content}`
                    : 'Hãy gửi lời chào đầu tiên 👋'}
                </p>
              </div>

              {conv.unreadCount > 0 && <span className="unread-badge">{conv.unreadCount}</span>}
            </div>
          ))}
        </div>
      </div>

      <div className={`chat-main ${!selectedId ? 'mobile-hidden' : ''}`}>
        {activeConversation ? (
          <>
            <div className="chat-header">
              <div className="chat-header-user">
                <button className="btn-back" onClick={() => openConversation(null)} aria-label="Quay lại">
                  <ArrowLeft size={20} />
                </button>
                <Avatar user={activeConversation.partner} size={40} />
                <div>
                  <div className="chat-header-name">{activeConversation.partner.name}</div>
                  <div className={`chat-header-status ${activeConversation.partner.isOnline ? 'online' : ''}`}>
                    {partnerStatusText(activeConversation.partner)}
                  </div>
                </div>
              </div>

              <div className="chat-header-actions">
                {partnerIsTutor && (
                  <button
                    type="button"
                    onClick={() => {
                      if (canCheckReview && eligibleBookings.length > 0) {
                        setReviewOpen(true);
                      } else {
                        setReviewsListOpen(true);
                      }
                    }}
                    className={`btn-header-action ${canCheckReview && eligibleBookings.length > 0 ? 'review-ready' : 'review'}`}
                  >
                    <Star size={14} className={canCheckReview && eligibleBookings.length > 0 ? 'fill-amber-500 text-amber-500' : ''} />
                    <span>{canCheckReview && eligibleBookings.length > 0 ? 'Đánh giá' : 'Xem đánh giá'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="btn-header-action report"
                >
                  <Flag size={14} />
                  <span>Báo cáo</span>
                </button>
              </div>
            </div>

            {notice && (
              <div className="chat-success-banner" onClick={() => setNotice('')}>
                <CheckCircle2 size={14} /> {notice}
              </div>
            )}

            {error && (
              <div className="chat-error-banner" onClick={dismissError}>
                <AlertCircle size={14} /> {error}
              </div>
            )}

            <div className="chat-messages-body">
              {!messages ? (
                <p className="chat-empty-text">Đang tải tin nhắn...</p>
              ) : messages.length === 0 ? (
                <p className="chat-empty-text">Chưa có tin nhắn nào. Hãy gửi lời chào đầu tiên!</p>
              ) : (
                messages.map((msg) => {
                  const mine = msg.senderId === myId;
                  return (
                    <div key={msg.id} className={`message-row ${mine ? 'me' : 'other'}`}>
                      <div className={`message-bubble ${msg.status || ''}`}>
                        <div className="message-content">{msg.content}</div>
                        <span className="message-time-text">
                          {msg.status === 'sending' ? 'Đang gửi...' : formatMessageTime(msg.createdAt)}
                        </span>
                      </div>
                      {msg.status === 'failed' && (
                        <button className="message-retry" onClick={() => retryMessage(msg)}>
                          <RotateCw size={12} /> Gửi lỗi, thử lại
                        </button>
                      )}
                      {msg.id === lastSeenId && <span className="message-seen">Đã xem</span>}
                    </div>
                  );
                })
              )}
              {isPartnerTyping && (
                <div className="message-row other">
                  <div className="message-bubble typing-bubble">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            <div className="chat-footer">
              <input
                ref={inputRef}
                type="text"
                placeholder={isClosed ? 'Cuộc trò chuyện đã đóng' : 'Nhập tin nhắn...'}
                className="chat-input"
                value={inputMessage}
                maxLength={2000}
                disabled={isClosed}
                onChange={(e) => {
                  setInputMessage(e.target.value);
                  setTyping(e.target.value.length > 0);
                }}
                onKeyDown={handleKeyDown}
              />
              <button
                className="btn-send"
                onClick={handleSendMessage}
                disabled={!inputMessage.trim() || isClosed}
                aria-label="Gửi"
              >
                <Send size={16} />
              </button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
            Chọn một cuộc hội thoại từ danh sách bên trái để bắt đầu chat
          </div>
        )}
      </div>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        reportedUser={partner}
        auth={auth}
        onSubmitted={() => setNotice('Đã gửi khiếu nại tới Admin. Cảm ơn bạn đã phản hồi!')}
      />

      <ReviewModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        tutor={partner}
        eligibleBookings={eligibleBookings}
        auth={auth}
        onSubmitted={() => {
          setNotice('Đã gửi đánh giá gia sư thành công!');
          setReviewRefreshKey((k) => k + 1);
        }}
      />

      <TutorReviewsModal
        open={reviewsListOpen}
        onClose={() => setReviewsListOpen(false)}
        tutor={partner}
        refreshKey={reviewRefreshKey}
        canWriteReview={myRole === 'student' && partnerIsTutor}
        onWriteReview={() => {
          setReviewsListOpen(false);
          setReviewOpen(true);
        }}
      />
    </div>
  );
}
