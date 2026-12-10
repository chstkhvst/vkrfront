import { createContext, ReactNode, useState } from "react";
import {
  Client,
  SupportTicketDTO,
  CreateSupportTicketDTO,
  ResolveTicketDTO,
} from "../client/apiClient";

interface SupportTicketContextProps {
  tickets: SupportTicketDTO[];
  userTickets: SupportTicketDTO[]; 
  moderatorTickets: SupportTicketDTO[]; 
  selectedTicket: SupportTicketDTO | null;

  isLoading: boolean;
  error: string | null;

  // Методы
  fetchTickets: (onlyActive?: boolean, search?: string) => Promise<void>;
  fetchTicketById: (id: number) => Promise<SupportTicketDTO | null>;
  fetchTicketsByUserId: (userId: string) => Promise<void>;
  fetchTicketsByModeratorId: (moderatorId: string) => Promise<void>;
  createTicket: (data: CreateSupportTicketDTO) => Promise<SupportTicketDTO | null>;
  resolveTicket: (id: number, data: ResolveTicketDTO) => Promise<boolean>;
  
  selectTicket: (ticket: SupportTicketDTO | null) => void;
  clearTickets: () => void;
}

export const SupportTicketContext = createContext<SupportTicketContextProps | undefined>(undefined);

export const SupportTicketProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [tickets, setTickets] = useState<SupportTicketDTO[]>([]);
  const [userTickets, setUserTickets] = useState<SupportTicketDTO[]>([]);
  const [moderatorTickets, setModeratorTickets] = useState<SupportTicketDTO[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicketDTO | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apiClient = new Client(process.env.REACT_APP_API_URL || "");

  //Получить все тикеты
const fetchTickets = async (onlyActive: boolean = true, search?: string): Promise<void> => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiClient.ticketsAll(onlyActive, search);
      setTickets(data || []);
    } catch (err) {
      console.error("Ошибка при загрузке тикетов:", err);
      setError("Не удалось загрузить обращения");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTicketById = async (id: number): Promise<SupportTicketDTO | null> => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiClient.ticketsGET(id);
      return data;
    } catch (err) {
      console.error("Ошибка при загрузке тикета:", err);
      setError("Не удалось загрузить обращение");
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  // получить тикеты конкретного пользователя
  const fetchTicketsByUserId = async (userId: string): Promise<void> => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiClient.user2(userId);
      setUserTickets(data || []);
    } catch (err) {
      console.error("Ошибка при загрузке тикетов пользователя:", err);
      setError("Не удалось загрузить тикеты");
    } finally {
      setIsLoading(false);
    }
  };

  // тикеты модера
  const fetchTicketsByModeratorId = async (moderatorId: string): Promise<void> => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiClient.moderator(moderatorId);
      setModeratorTickets(data || []);
    } catch (err) {
      console.error("Ошибка при загрузке тикетов модератора:", err);
      setError("Не удалось загрузить тикеты");
    } finally {
      setIsLoading(false);
    }
  };

  const createTicket = async (data: CreateSupportTicketDTO): Promise<SupportTicketDTO | null> => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await apiClient.ticketsPOST(data);
      return result;
    } catch (err: any) {
      console.error("Ошибка при создании тикета:", err);
      
      let errorText = "Не удалось отправить обращение";
      if (err?.response) {
        try {
          const parsed = JSON.parse(err.response);
          errorText = parsed.message || err.response;
        } catch {
          errorText = err.response;
        }
      }
      
      setError(errorText);
      throw new Error(errorText); 
    } finally {
      setIsLoading(false);
    }
  };

  // закрыть тикет
  const resolveTicket = async (id: number, data: ResolveTicketDTO): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      await apiClient.resolve(id, data);
      await fetchTickets(); //обновляем общий список
      return true;
    } catch (err: any) {
      console.error("Ошибка при закрытии тикета:", err);
      
      let errorText = "Не удалось закрыть обращение";
      if (err?.response) {
        try {
          const parsed = JSON.parse(err.response);
          errorText = parsed.message || err.response;
        } catch {
          errorText = err.response;
        }
      }
      
      setError(errorText);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  // Выбор тикета
  const selectTicket = (ticket: SupportTicketDTO | null) => {
    setSelectedTicket(ticket);
  };

  //очистка
  const clearTickets = () => {
    setTickets([]);
    setUserTickets([]);
    setModeratorTickets([]);
    setError(null);
  };

  return (
    <SupportTicketContext.Provider
      value={{
        tickets,
        userTickets,
        moderatorTickets,
        selectedTicket,
        isLoading,
        error,
        fetchTickets,
        fetchTicketById,
        fetchTicketsByUserId,
        fetchTicketsByModeratorId,
        createTicket,
        resolveTicket,
        selectTicket,
        clearTickets,
      }}
    >
      {children}
    </SupportTicketContext.Provider>
  );
};