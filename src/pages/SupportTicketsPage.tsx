import React, { useContext, useEffect, useState } from "react";
import {
  Box,
  Typography,
  Card,
  CardContent,
  Stack,
  CircularProgress,
  Button,
  Paper,
  Divider,
  Avatar,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Grid,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { SupportTicketContext } from "../context/SupportTicketContext";
import { useNotification } from "../components/Notification";
import { SupportTicketDTO, ResolveTicketDTO } from "../client/apiClient";
import { SURFACE } from "../theme";
import { ChatBubbleOutline, CheckCircleOutline, PersonOutline } from "@mui/icons-material";

export const SupportTicketsPage: React.FC = () => {
  const context = useContext(SupportTicketContext);
  const { showNotification } = useNotification();
  const navigate = useNavigate();

  const [selectedTicket, setSelectedTicket] = useState<SupportTicketDTO | null>(null);
  const [moderatorResponse, setModeratorResponse] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showOnlyActive, setShowOnlyActive] = useState(true);

  const { tickets, isLoading, fetchTickets, resolveTicket } = context!;

  // загрузка тикетов при монтировании и при изменении фильтров
  useEffect(() => {
    fetchTickets(showOnlyActive, searchQuery);
  }, [showOnlyActive]);

  // Открытие модалки
  const handleOpenResolveModal = (ticket: SupportTicketDTO) => {
    setSelectedTicket(ticket);
    setModeratorResponse("");
  };

  // Закрытие модалки
  const handleCloseResolveModal = () => {
    if (isSubmitting) return;
    setSelectedTicket(null);
    setModeratorResponse("");
  };

  // Отправка ответа
  const handleResolveSubmit = async () => {
    if (!selectedTicket?.id || !moderatorResponse.trim()) {
      showNotification("Пожалуйста, напишите ответ", "warning");
      return;
    }

    setIsSubmitting(true);
    try {
      const success = await resolveTicket(selectedTicket.id, new ResolveTicketDTO({
        moderatorResponse: moderatorResponse.trim(),
      }));

      if (success) {
        showNotification("Обращение успешно закрыто", "success");
        handleCloseResolveModal();
      } else {
        showNotification("Не удалось закрыть обращение", "error");
      }
    } catch (err: any) {
      showNotification(err.message || "Ошибка при закрытии", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Загрузка
  if (isLoading && tickets.length === 0) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
        <CircularProgress size={60} />
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 1200, mx: "auto", px: 3, py: 4 }}>
      <Stack spacing={3}>
        {/* ЗАГОЛОВОК */}
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700, color: "#1c022c" }}>
              Обращения в поддержку
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Всего обращений: {tickets.length}
            </Typography>
          </Box>
        </Box>
        {/* ПАНЕЛЬ ФИЛЬТРОВ */}
        <Box display="flex" gap={2} alignItems="center">
          <TextField
            fullWidth
            size="small"
            placeholder="Поиск по нику"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                fetchTickets(showOnlyActive, searchQuery);
              }
            }}
            sx={{ 
              '& .MuiOutlinedInput-root': { 
                borderRadius: 2,
                bgcolor: 'white',
              } 
            }}
          />
          
          <Button
            variant={showOnlyActive ? "contained" : "outlined"}
            onClick={() => setShowOnlyActive(!showOnlyActive)}
            sx={{
              textTransform: 'none',
              whiteSpace: 'nowrap',
              bgcolor: showOnlyActive ? '#949cff' : 'transparent',
              borderColor: '#949cff',
              color: showOnlyActive ? 'white' : '#949cff',
              '&:hover': {
                bgcolor: showOnlyActive ? '#7c84f4' : 'rgba(148, 156, 255, 0.1)',
                borderColor: '#949cff',
              }
            }}
          >
            {showOnlyActive ? "Показать все" : "Только активные"}
          </Button>
        </Box>

        {/* СПИСОК ТИКЕТОВ */}
        <Grid container spacing={3}>
          {tickets.map((ticket) => (
            <Grid size={{ xs: 12 }} key={ticket.id}>
              <Card
                elevation={0}
                sx={{
                  border: "1px solid rgba(148, 156, 255, 0.2)",
                  borderRadius: 2,
                  transition: "all 0.2s ease",
                  "&:hover": {
                    boxShadow: "0 4px 12px rgba(148, 156, 255, 0.15)",
                  },
                }}
              >
                <CardContent sx={{ p: 3 }}>
                  <Stack spacing={2}>
                    {/* ВЕРХНЯЯ СТРОКА: юзер и дата */}
                    <Box display="flex" justifyContent="space-between" alignItems="center">
                      <Box display="flex" alignItems="center" gap={2}>
                        <Avatar
                          src={ticket.sender?.profileImagePath || ""}
                          sx={{ width: 40, height: 40, bgcolor: "#949cff" }}
                        >
                          {ticket.sender?.userName?.charAt(0).toUpperCase()}
                        </Avatar>
                        <Box>
                          <Typography variant="subtitle2" sx={{ fontWeight: 600, color: "#1c022c" }}>
                            {ticket.sender?.userName || "Неизвестный пользователь"}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {ticket.createdAt ? new Date(ticket.createdAt).toLocaleString("ru-RU") : ""}
                          </Typography>
                        </Box>
                        {/* ОТВЕТ МОДЕРАТОРА */}
                        {ticket.isResolved && ticket.moderatorResponse && (
                          <Box sx={{ mt: 1, p: 2, bgcolor: "rgba(148, 156, 255, 0.05)", borderRadius: 2 }}>
                            <Typography variant="caption" color="text.secondary" display="block" gutterBottom>
                              Ответ модератора:
                            </Typography>
                            <Typography variant="body2">
                              {ticket.moderatorResponse}
                            </Typography>
                          </Box>
                        )}
                      </Box>

                      {ticket.isResolved ? (
                        <Chip
                          label="Закрыт"
                          size="small"
                          sx={{ bgcolor: SURFACE.softSuccess, color: "success.main" }}
                        />
                      ) : (
                        <Chip
                          label="В ожидании"
                          size="small"
                          sx={{ bgcolor: SURFACE.softWarning, color: "warning.main" }}
                        />
                      )}
                    </Box>

                    <Divider />

                    {/* ТЕКСТ ОБРАЩЕНИЯ */}
                    <Box>
                      <Typography variant="body1" sx={{ color: "text.primary", whiteSpace: "pre-wrap" }}>
                        {ticket.message}
                      </Typography>
                    </Box>

                    {!ticket.isResolved && (
                      <Box display="flex" justifyContent="flex-end" mt={1}>
                        <Button
                          variant="contained"
                          startIcon={<CheckCircleOutline />}
                          onClick={() => handleOpenResolveModal(ticket)}
                          sx={{
                            bgcolor: "#949cff",
                            "&:hover": { bgcolor: "#7c84f4" },
                            textTransform: "none",
                            borderRadius: 2,
                            px: 3,
                          }}
                        >
                          Ответить и закрыть
                        </Button>
                      </Box>
                    )}
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ))}

          {tickets.length === 0 && (
            <Grid size={{ xs: 12 }}>
              <Paper
                elevation={0}
                sx={{
                  p: 6,
                  textAlign: "center",
                  border: "1px dashed rgba(148, 156, 255, 0.3)",
                  borderRadius: 2,
                }}
              >
                <Typography variant="h6" color="text.secondary">
                  Нет активных обращений
                </Typography>
              </Paper>
            </Grid>
          )}
        </Grid>
      </Stack>

      {/* МОДАЛКА ОТВЕТА */}
      <Dialog
        open={!!selectedTicket}
        onClose={handleCloseResolveModal}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, p: 1 } }}
      >
        <DialogTitle sx={{ fontWeight: 600 }}>Ответ на обращение</DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2, mb: 3, p: 2, bgcolor: "rgba(148, 156, 255, 0.05)", borderRadius: 2 }}>
            <Typography variant="caption" color="text.secondary" display="block" gutterBottom>
              Текст обращения:
            </Typography>
            <Typography variant="body1" sx={{ fontStyle: "italic" }}>
              "{selectedTicket?.message}"
            </Typography>
          </Box>
          
          <TextField
            fullWidth
            multiline
            rows={4}
            label="Ответ модератора"
            placeholder="Опишите решение проблемы..."
            value={moderatorResponse}
            onChange={(e) => setModeratorResponse(e.target.value)}
            disabled={isSubmitting}
            sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={handleCloseResolveModal}
            disabled={isSubmitting}
            sx={{ textTransform: "none", color: "text.secondary" }}
          >
            Отмена
          </Button>
          <Button
            variant="contained"
            onClick={handleResolveSubmit}
            disabled={isSubmitting || !moderatorResponse.trim()}
            sx={{
              bgcolor: "#949cff",
              "&:hover": { bgcolor: "#7c84f4" },
              textTransform: "none",
            }}
          >
            {isSubmitting ? "Отправка..." : "Закрыть тикет"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};