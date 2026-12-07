import { createContext, ReactNode, useState } from "react";
import { Client, EventCommentDTO, CreateEventCommentDTO } from "../client/apiClient";

interface CommentContextProps {
    comments: EventCommentDTO[];
    isLoading: boolean;
    error: string | null;

    fetchComments: (eventId: number) => Promise<void>;
    addComment: (eventId: number, text: string) => Promise<EventCommentDTO | null>;
    deleteComment: (eventId: number, commentId: number) => Promise<boolean>;
    clearComments: () => void;
}

export const CommentContext = createContext<CommentContextProps | undefined>(undefined);

export const CommentProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [comments, setComments] = useState<EventCommentDTO[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    const apiClient = new Client(process.env.REACT_APP_API_URL || '');

    const fetchComments = async (eventId: number): Promise<void> => {
        setIsLoading(true);
        setError(null);
        try {
            const data = await apiClient.commentsAll(eventId);
            setComments(data || []);
        } catch (err) {
            console.error("Ошибка при загрузке комментариев:", err);
            setError("Не удалось загрузить комментарии");
        } finally {
            setIsLoading(false);
        }
    };

    const addComment = async (eventId: number, text: string): Promise<EventCommentDTO | null> => {
        setIsLoading(true);
        setError(null);
        try {
            const dto: CreateEventCommentDTO = new CreateEventCommentDTO();
            dto.text = text;
            
            const created = await apiClient.commentsPOST(eventId, dto);
            
            // новый коммент в начало списка
            setComments(prev => [created, ...prev]);
            return created;
        } catch (err: any) {
            const errorText = JSON.parse(err?.response)?.message || err?.message || "Не удалось добавить комментарий";
            setError(errorText);
            throw new Error(errorText); 
        } finally {
            setIsLoading(false);
        }
    };

    const deleteComment = async (eventId: number, commentId: number): Promise<boolean> => {
        setIsLoading(true);
        setError(null);
        try {
            await apiClient.commentsDELETE(eventId, commentId);
            
            // Удаляем из стейта
            setComments(prev => prev.filter(c => c.id !== commentId));
            return true;
        } catch (err) {
            console.error("Ошибка при удалении комментария:", err);
            setError("Не удалось удалить комментарий");
            return false;
        } finally {
            setIsLoading(false);
        }
    };

    const clearComments = () => {
        setComments([]);
        setError(null);
    };

    return (
        <CommentContext.Provider value={{
            comments,
            isLoading,
            error,
            fetchComments,
            addComment,
            deleteComment,
            clearComments
        }}>
            {children}
        </CommentContext.Provider>
    );
};