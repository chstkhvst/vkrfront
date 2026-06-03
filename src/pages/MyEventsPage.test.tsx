import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MyEventPage } from './MyEventsPage';
import { AttendanceContext } from '../context/AttendanceContext';
import { VolunteerEventContext } from '../context/EventContext';
import { NotificationForUserContext } from '../context/NotificationForUserContext';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../components/Notification';

const mockNavigate = jest.fn();

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
}));

jest.mock('../context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('../components/Notification', () => ({
  useNotification: jest.fn(),
}));

jest.mock('../components/ParticipantsList', () => ({
  ParticipantsList: ({ eventId }: any) => (
    <div>Participants for event {eventId}</div>
  ),
}));

const mockFetchAttendancesByUserId = jest.fn();
const mockFetchAttendanceStatuses = jest.fn();
const mockGetEventsByUserId = jest.fn();
const mockUpdateEventByOrganizer = jest.fn();
const mockMarkCancelled = jest.fn();
const mockCreateForEvent = jest.fn();
const mockShowNotification = jest.fn();

const futureDate = new Date();
futureDate.setDate(futureDate.getDate() + 3);

const nearFutureDate = new Date();
nearFutureDate.setHours(nearFutureDate.getHours() + 5);

const pastDate = new Date();
pastDate.setDate(pastDate.getDate() - 3);

const mockEvents = [
  {
    id: 1,
    name: 'Активное мероприятие',
    address: 'Москва',
    eventDateTime: futureDate.toISOString(),
    eventStatus: {
      id: 2,
      name: 'Одобрено',
    },
  },
  {
    id: 2,
    name: 'Прошедшее мероприятие',
    address: 'СПб',
    eventDateTime: pastDate.toISOString(),
    eventStatus: {
      id: 5,
      name: 'Завершено',
    },
  },
  {
    id: 3,
    name: 'Будущее мероприятие',
    address: 'Казань',
    eventDateTime: nearFutureDate.toISOString(),
    eventStatus: {
      id: 2,
      name: 'Одобрено',
    },
  },
];

const renderComponent = (
  attendanceError = null,
  attendanceLoading = false
) => {
  return render(
    <AttendanceContext.Provider
      value={
        {
          fetchAttendancesByUserId: mockFetchAttendancesByUserId,
          fetchAttendanceStatuses: mockFetchAttendanceStatuses,
          markCancelled: mockMarkCancelled,
          isLoading: attendanceLoading,
          error: attendanceError,
        } as any
      }
    >
      <VolunteerEventContext.Provider
        value={
          {
            getEventsByUserId: mockGetEventsByUserId,
            updateEventByOrganizer: mockUpdateEventByOrganizer,
          } as any
        }
      >
        <NotificationForUserContext.Provider
          value={
            {
              createForEvent: mockCreateForEvent,
            } as any
          }
        >
          <MyEventPage />
        </NotificationForUserContext.Provider>
      </VolunteerEventContext.Provider>
    </AttendanceContext.Provider>
  );
};

describe('MyEventPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    mockFetchAttendancesByUserId.mockResolvedValue([]);
    mockFetchAttendanceStatuses.mockResolvedValue([]);
    mockGetEventsByUserId.mockResolvedValue(mockEvents);

    (useAuth as jest.Mock).mockReturnValue({
      user: {
        role: 'organizer',
        user: {
          id: 'user1',
        },
      },
    });

    (useNotification as jest.Mock).mockReturnValue({
      showNotification: mockShowNotification,
    });
  });

  it('загружает мероприятия пользователя', async () => {
    renderComponent();

    await waitFor(() => {
      expect(mockGetEventsByUserId).toHaveBeenCalledWith('user1');
    });

    expect(mockFetchAttendancesByUserId).toHaveBeenCalledWith('user1');
  });

  it('отображает активные мероприятия', async () => {
    renderComponent();

    expect(
      await screen.findByText('Активное мероприятие')
    ).toBeInTheDocument();

    expect(
      screen.queryByText('Прошедшее мероприятие')
    ).not.toBeInTheDocument();
  });

  it('переключает вкладку на историю', async () => {
    renderComponent();

    const historyTab = await screen.findByRole('tab', {
      name: 'История',
    });

    await userEvent.click(historyTab);

    expect(
      await screen.findByText('Прошедшее мероприятие')
    ).toBeInTheDocument();
  });

  it('переходит на страницу редактирования', async () => {
    renderComponent();

    const editButtons = await screen.findAllByRole('button', {
      name: 'Редактировать',
    });

    await userEvent.click(editButtons[0]);

    expect(mockNavigate).toHaveBeenCalledWith('/edit-event/1');
  });

  it('кнопка редактирования неактивна для мероприятия менее чем за 24 часа', async () => {
    renderComponent();

    const editButtons = await screen.findAllByRole('button', {
      name: 'Редактировать',
    });

    expect(editButtons[1]).toBeDisabled();
  });

  it('открывает диалог отмены мероприятия', async () => {
    renderComponent();

    const cancelButtons = await screen.findAllByRole('button', {
      name: 'Отменить',
    });

    await userEvent.click(cancelButtons[0]);

    expect(
      screen.getByText('Вы уверены, что хотите отменить мероприятие?')
    ).toBeInTheDocument();
  });

  it('успешно отменяет мероприятие', async () => {
    mockMarkCancelled.mockResolvedValue(true);
    mockUpdateEventByOrganizer.mockResolvedValue(true);

    renderComponent();

    const cancelButtons = await screen.findAllByRole('button', {
      name: 'Отменить',
    });

    await userEvent.click(cancelButtons[0]);

    const confirmButton = screen.getByRole('button', {
      name: 'Да, отменить',
    });

    await userEvent.click(confirmButton);

    await waitFor(() => {
      expect(mockMarkCancelled).toHaveBeenCalledWith(1);
    });

    expect(mockUpdateEventByOrganizer).toHaveBeenCalled();
    expect(mockCreateForEvent).toHaveBeenCalled();
    expect(mockShowNotification).toHaveBeenCalledWith(
      'Мероприятие успешно отменено',
      'success'
    );
  });

  it('показывает ошибку при отмене заявок участников', async () => {
    mockMarkCancelled.mockResolvedValue(false);

    renderComponent();

    const cancelButtons = await screen.findAllByRole('button', {
      name: 'Отменить',
    });

    await userEvent.click(cancelButtons[0]);

    const confirmButton = screen.getByRole('button', {
      name: 'Да, отменить',
    });

    await userEvent.click(confirmButton);

    await waitFor(() => {
      expect(mockShowNotification).toHaveBeenCalledWith(
        'Ошибка при отмене заявок участников',
        'error'
      );
    });
  });

  it('показывает ошибку обновления мероприятия', async () => {
    mockMarkCancelled.mockResolvedValue(true);
    mockUpdateEventByOrganizer.mockResolvedValue(false);

    renderComponent();

    const cancelButtons = await screen.findAllByRole('button', {
      name: 'Отменить',
    });

    await userEvent.click(cancelButtons[0]);

    const confirmButton = screen.getByRole('button', {
      name: 'Да, отменить',
    });

    await userEvent.click(confirmButton);

    await waitFor(() => {
      expect(mockShowNotification).toHaveBeenCalledWith(
        'Ошибка при обновлении статуса мероприятия',
        'error'
      );
    });
  });

  it('отображает circular во время загрузки', () => {
    renderComponent(null, true);

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('показывает сообщение при отсутствии мероприятий', async () => {
    mockGetEventsByUserId.mockResolvedValue([]);

    renderComponent();

    expect(
      await screen.findByText('На данный момент мероприятий нет')
    ).toBeInTheDocument();
  });
});