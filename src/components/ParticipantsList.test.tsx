import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ParticipantsList } from './ParticipantsList';
import { AttendanceContext } from '../context/AttendanceContext';
import { NotificationProvider } from './Notification';

// Мокаем зависимости
const mockFetchAttendancesByEventId = jest.fn();
const mockUpdateAttendance = jest.fn();
const mockMarkNoShow = jest.fn();
const mockMarkAttendance = jest.fn();

const mockParticipants = [
    {
        id: 1,
        userId: 101,
        attendanceStatusId: 1, 
        user: {
            id: 101,
            fullname: 'Петров Иван Иванович',
            userName: 'ivan',
        },
    },
    {
        id: 2,
        userId: 102,
        attendanceStatusId: 1,
        user: {
            id: 102,
            fullname: 'Сидорова Мария Михайловна',
            userName: 'maria',
        },
    },
    {
        id: 3,
        userId: 103,
        attendanceStatusId: 3,
        user: {
            id: 103,
            fullname: 'Иванов Алексей Павлович',
            userName: 'alex',
        },
    },
];

const renderComponent = (props = {}) => {
    const defaultProps = {
        eventId: 1,
        eventDateTime: new Date(Date.now() + 3600000), // через час
    };

    return render(
        <NotificationProvider>
            <AttendanceContext.Provider value={{
                fetchAttendancesByEventId: mockFetchAttendancesByEventId,
                updateAttendance: mockUpdateAttendance,
                markNoShow: mockMarkNoShow,
                markAttendance: mockMarkAttendance,
            } as any}>
                <ParticipantsList {...defaultProps} {...props} />
            </AttendanceContext.Provider>
        </NotificationProvider>
    );
};

describe('ParticipantsList', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockFetchAttendancesByEventId.mockResolvedValue(mockParticipants);
    });

    it('поиск участников', async () => {
        renderComponent();
        
        await waitFor(() => {
            expect(screen.getByText('Петров Иван Иванович')).toBeInTheDocument();
        });
        
        const searchInput = screen.getByPlaceholderText('Поиск');
        await userEvent.type(searchInput, 'Иван');
        
        expect(screen.getByText('Петров Иван Иванович')).toBeInTheDocument();
        expect(screen.queryByText('Сидорова Мария Михайловна')).not.toBeInTheDocument();
        
        await userEvent.clear(searchInput);
        await userEvent.type(searchInput, 'maria');
        
        expect(screen.getByText('Сидорова Мария Михайловна')).toBeInTheDocument();
        expect(screen.queryByText('Петров Иван Иванович')).not.toBeInTheDocument();
    });

    it('корректно отмечает присутствие участника', async () => {
        mockMarkAttendance.mockResolvedValue(undefined);
        
        renderComponent();
        
        await waitFor(() => {
            expect(screen.getByText('Петров Иван Иванович')).toBeInTheDocument();
        });
        
        const checkButtons = await screen.findAllByRole('button', { name: /отметить присутствие/i });
        await userEvent.click(checkButtons[0]);
        
        await waitFor(() => {
            expect(mockMarkAttendance).toHaveBeenCalledWith(1, false);
            expect(mockFetchAttendancesByEventId).toHaveBeenCalledTimes(2);
        });
    });

    it('отмечает неявку 1 пользователя', async () => {
        mockUpdateAttendance.mockResolvedValue(undefined);
        
        renderComponent();
        
        await waitFor(() => {
            expect(screen.getByText('Петров Иван Иванович')).toBeInTheDocument();
        });
        
        const closeButtons = await screen.findAllByRole('button', { name: /отметить неявку/i });
        await userEvent.click(closeButtons[0]);
        
        await waitFor(() => {
            expect(mockUpdateAttendance).toHaveBeenCalledWith(
                1,
                expect.objectContaining({ attendanceStatusId: 4 }) // NO_SHOW
            );
        });
    });

    it('отмечают все неявки', async () => {
        mockMarkNoShow.mockResolvedValue(undefined);
        
        renderComponent();
        
        await waitFor(() => {
            expect(screen.getByText('Петров Иван Иванович')).toBeInTheDocument();
        });
        
        const markAllButton = screen.getByRole('button', { name: /Отметить оставшихся/i });
        expect(markAllButton).toBeEnabled();
        
        await userEvent.click(markAllButton);
        
        const confirmButton = screen.getByRole('button', { name: 'Подтвердить' });
        await userEvent.click(confirmButton);
        
        await waitFor(() => {
            expect(mockMarkNoShow).toHaveBeenCalledWith(1);
            expect(mockFetchAttendancesByEventId).toHaveBeenCalled();
        });
    });

    it('если все отмечены, кнопка неактивна', async () => {
        const allMarkedParticipants = [
            { ...mockParticipants[0], attendanceStatusId: 3 }, 
            { ...mockParticipants[1], attendanceStatusId: 4 }, 
        ];
        mockFetchAttendancesByEventId.mockResolvedValue(allMarkedParticipants);
        
        renderComponent();
        
        await waitFor(() => {
            expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        });
        
        const markAllButton = screen.queryByRole('button', { name: /Отметить оставшихся/i });
        expect(markAllButton).toBeDisabled();
    });

    it('для отмеченного кнопки неактивны', async () => {
        renderComponent();
        
        await waitFor(() => {
            const checkButtons = screen.getAllByRole('button', { name: /отметить присутствие/i });
            expect(checkButtons).toHaveLength(2); 
        });

        expect(screen.queryByText('Присутствовал')).toBeInTheDocument();
    });

    it('обработка ошибок загрузки', async () => {
        mockFetchAttendancesByEventId.mockRejectedValue(new Error('Network error'));
        
        renderComponent();
        
        await waitFor(() => {
            expect(screen.getByText('Ошибка загрузки участников')).toBeInTheDocument();
        });
    });

    it('кнопки активны за 2 часа до начала мероприятия', async () => {
        const farFuture = new Date();
        farFuture.setHours(farFuture.getHours() + 5);
        
        renderComponent({ eventDateTime: farFuture });
        
        await waitFor(() => {
            expect(screen.getByText('Петров Иван Иванович')).toBeInTheDocument();
        });
        expect(screen.queryByRole('button', { name: /отметить присутствие/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /отметить неявку/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Отметить оставшихся/i })).not.toBeInTheDocument();
    });

    it('корректно отображает, если нет участников', async () => {
        mockFetchAttendancesByEventId.mockResolvedValue([]);
        
        renderComponent();
        
        await waitFor(() => {
            expect(screen.getByText('Нет участников')).toBeInTheDocument();
        });
    });

    it('обработка ошибок отметки', async () => {
        mockMarkAttendance.mockRejectedValue(new Error('Server error'));
        
        renderComponent();
        
        await waitFor(() => {
            expect(screen.getByText('Петров Иван Иванович')).toBeInTheDocument();
        });
        
        const checkButtons = await screen.findAllByRole('button', { name: /отметить присутствие/i });
        await userEvent.click(checkButtons[0]);
        
        await waitFor(() => {
            expect(screen.getByText('Ошибка при отметке посещения')).toBeInTheDocument();
        });
    });
});