import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import NotificationBell from './NotificationBell';
import { NotificationForUserContext } from '../context/NotificationForUserContext';

const mockFetchNotifications = jest.fn();
const mockFetchUnreadCount = jest.fn();
const mockMarkAsRead = jest.fn();
const mockMarkAllAsRead = jest.fn();

const mockNotifications = [
    {
        id: 1,
        message: 'Мероприятие одобрено"',
        isRead: false,
        createdAt: new Date().toISOString(),
    },
    {
        id: 2,
        message: 'Мероприятие "Субботник" отменено',
        isRead: true,
        createdAt: new Date().toISOString(),
    },
    {
        id: 3,
        message: 'Мероприятие отклонено',
        isRead: false,
        createdAt: new Date().toISOString(),
    },
];

const renderComponent = (props = {}) => {
    const defaultProps = {
        userId: 'user-123',
    };

    const contextValue = {
        notifications: mockNotifications,
        unreadCount: 2,
        isLoading: false,
        fetchNotifications: mockFetchNotifications,
        fetchUnreadCount: mockFetchUnreadCount,
        markAsRead: mockMarkAsRead,
        markAllAsRead: mockMarkAllAsRead,
    };

    return render(
        <NotificationForUserContext.Provider value={contextValue as any}>
            <NotificationBell {...defaultProps} {...props} />
        </NotificationForUserContext.Provider>
    );
};

describe('NotificationBell', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockFetchNotifications.mockResolvedValue(undefined);
        mockFetchUnreadCount.mockResolvedValue(2);
        mockMarkAsRead.mockResolvedValue(undefined);
        mockMarkAllAsRead.mockResolvedValue(undefined);
    });

    it('при нажатии на колокольчик разворачивает уведомления', async () => {
        renderComponent();
        
        const bellButton = screen.getByRole('button');
        await userEvent.click(bellButton);
        
        await waitFor(() => {
            expect(mockFetchNotifications).toHaveBeenCalledWith('user-123');
            expect(screen.getByText('Уведомления')).toBeInTheDocument();
        });
    });

    it('отметка уведомления как прочитанное', async () => {
        renderComponent();
        
        const bellButton = screen.getByRole('button');
        await userEvent.click(bellButton);
        
        await waitFor(() => {
            expect(screen.getByText('Мероприятие одобрено"')).toBeInTheDocument();
        });
        
        const firstNotification = screen.getByText('Мероприятие одобрено"');
        await userEvent.click(firstNotification);
        
        await waitFor(() => {
            expect(mockMarkAsRead).toHaveBeenCalledWith(1, 'user-123');
        });
    });

    it('отметка всех как прочитанных', async () => {
        renderComponent();
        
        const bellButton = screen.getByRole('button');
        await userEvent.click(bellButton);
        
        await waitFor(() => {
            expect(screen.getByText('Отметить все')).toBeInTheDocument();
        });
        
        const markAllButton = screen.getByText('Отметить все');
        await userEvent.click(markAllButton);
        
        await waitFor(() => {
            expect(mockMarkAllAsRead).toHaveBeenCalledWith('user-123');
        });
    });

    it('при загрузке circular', async () => {
        const loadingContext = {
            notifications: [],
            unreadCount: 0,
            isLoading: true,
            fetchNotifications: mockFetchNotifications,
            fetchUnreadCount: mockFetchUnreadCount,
            markAsRead: mockMarkAsRead,
            markAllAsRead: mockMarkAllAsRead,
        };
        
        render(
            <NotificationForUserContext.Provider value={loadingContext as any}>
                <NotificationBell userId="user-123" />
            </NotificationForUserContext.Provider>
        );
        
        const bellButton = screen.getByRole('button');
        await userEvent.click(bellButton);
        
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('показывает, что нет уведомлений', async () => {
        const emptyContext = {
            notifications: [],
            unreadCount: 0,
            isLoading: false,
            fetchNotifications: mockFetchNotifications,
            fetchUnreadCount: mockFetchUnreadCount,
            markAsRead: mockMarkAsRead,
            markAllAsRead: mockMarkAllAsRead,
        };
        
        render(
            <NotificationForUserContext.Provider value={emptyContext as any}>
                <NotificationBell userId="user-123" />
            </NotificationForUserContext.Provider>
        );
        
        const bellButton = screen.getByRole('button');
        await userEvent.click(bellButton);
        
        expect(screen.getByText('Нет уведомлений')).toBeInTheDocument();
    });

    it('когда нет уведомлений, нет кнопки "отметить все"', async () => {
        const emptyContext = {
            notifications: [],
            unreadCount: 0,
            isLoading: false,
            fetchNotifications: mockFetchNotifications,
            fetchUnreadCount: mockFetchUnreadCount,
            markAsRead: mockMarkAsRead,
            markAllAsRead: mockMarkAllAsRead,
        };
        
        render(
            <NotificationForUserContext.Provider value={emptyContext as any}>
                <NotificationBell userId="user-123" />
            </NotificationForUserContext.Provider>
        );
        
        const bellButton = screen.getByRole('button');
        await userEvent.click(bellButton);
        
        expect(screen.queryByText('Отметить все')).not.toBeInTheDocument();
    });

    it('обновление количества непрочитанных', () => {
        renderComponent();
        
        expect(mockFetchUnreadCount).toHaveBeenCalledWith('user-123');
    });
});