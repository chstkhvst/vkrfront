import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EventsToVisitPage } from './EventsToVisitPage';
import { AttendanceContext } from '../context/AttendanceContext';
import { VolunteerEventContext } from '../context/EventContext';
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

jest.mock('../components/ReportUserModal', () => ({
  ReportUserModal: ({ open }: any) =>
    open ? <div>Report Modal</div> : null,
}));

const mockFetchAttendancesByUserId = jest.fn();
const mockFetchAttendanceStatuses = jest.fn();
const mockUpdateAttendance = jest.fn();
const mockShowNotification = jest.fn();

const futureDate = new Date();
futureDate.setDate(futureDate.getDate() + 2);

const pastDate = new Date();
pastDate.setDate(pastDate.getDate() - 2);

const mockAttendances = [
  {
    id: 1,
    attendanceStatusId: 1,
    attendanceStatus: {
      id: 1,
      name: 'Запланировано',
    },
    volunteerEvent: {
      id: 101,
      name: 'Будущее мероприятие',
      address: 'Москва',
      eventDateTime: futureDate.toISOString(),
      userId: 'org1',
      user: {
        userName: 'organizer',
        organizerProfile: {
          organizationName: 'Организация',
        },
      },
    },
  },
  {
    id: 2,
    attendanceStatusId: 3,
    attendanceStatus: {
      id: 3,
      name: 'Посещено',
    },
    volunteerEvent: {
      id: 102,
      name: 'Прошедшее мероприятие',
      address: 'СПб',
      eventDateTime: pastDate.toISOString(),
      userId: 'org2',
      user: {
        userName: 'org2',
      },
    },
  },
];

const renderComponent = () => {
  return render(
    <AttendanceContext.Provider
      value={
        {
          fetchAttendancesByUserId: mockFetchAttendancesByUserId,
          fetchAttendanceStatuses: mockFetchAttendanceStatuses,
          updateAttendance: mockUpdateAttendance,
          isLoading: false,
          error: null,
        } as any
      }
    >
      <VolunteerEventContext.Provider value={{} as any}>
        <EventsToVisitPage />
      </VolunteerEventContext.Provider>
    </AttendanceContext.Provider>
  );
};

describe('EventsToVisitPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    mockFetchAttendancesByUserId.mockResolvedValue(mockAttendances);
    mockFetchAttendanceStatuses.mockResolvedValue([]);

    (useAuth as jest.Mock).mockReturnValue({
      user: {
        user: {
          id: 'user1',
        },
      },
    });

    (useNotification as jest.Mock).mockReturnValue({
      showNotification: mockShowNotification,
    });
  });

  it('загружает посещения при монтировании', async () => {
    renderComponent();

    await waitFor(() => {
      expect(mockFetchAttendancesByUserId).toHaveBeenCalledWith('user1');
    });

    expect(mockFetchAttendanceStatuses).toHaveBeenCalled();
  });

  it('отображает активные мероприятия', async () => {
    renderComponent();

    await waitFor(() => {
      expect(
        screen.getByText('Будущее мероприятие')
      ).toBeInTheDocument();
    });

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

  it('открывает диалог отмены участия', async () => {
    renderComponent();

    const cancelButton = await screen.findByRole('button', {
      name: 'Отменить участие',
    });

    await userEvent.click(cancelButton);

    expect(
      screen.getByText('Вы уверены, что хотите отменить участие в мероприятии?')
    ).toBeInTheDocument();
  });

  it('успешно отменяет участие', async () => {
    mockUpdateAttendance.mockResolvedValue(true);

    renderComponent();

    const cancelButton = await screen.findByRole('button', {
      name: 'Отменить участие',
    });

    await userEvent.click(cancelButton);

    const confirmButton = screen.getByRole('button', {
      name: 'Да',
    });

    await userEvent.click(confirmButton);

    await waitFor(() => {
      expect(mockUpdateAttendance).toHaveBeenCalled();
    });

    expect(mockShowNotification).toHaveBeenCalledWith(
      'Участие отменено',
      'success'
    );
  });

  it('показывает ошибку отмены участия', async () => {
    mockUpdateAttendance.mockResolvedValue(false);

    renderComponent();

    const cancelButton = await screen.findByRole('button', {
      name: 'Отменить участие',
    });

    await userEvent.click(cancelButton);

    const confirmButton = screen.getByRole('button', {
      name: 'Да',
    });

    await userEvent.click(confirmButton);

    await waitFor(() => {
      expect(mockShowNotification).toHaveBeenCalledWith(
        'Ошибка при отмене участия',
        'error'
      );
    });
  });

  it('переходит на страницу события при клике на активное мероприятие', async () => {
    renderComponent();

    const card = await screen.findByText('Будущее мероприятие');

    await userEvent.click(card);

    expect(mockNavigate).toHaveBeenCalledWith(
      '/events/101',
      {
        state: {
          isCommunity: false,
        },
      }
    );
  });

  it('не переходит на страницу события во вкладке истории', async () => {
    renderComponent();

    const historyTab = await screen.findByRole('tab', {
      name: 'История',
    });

    await userEvent.click(historyTab);

    const historyCard = await screen.findByText(
      'Прошедшее мероприятие'
    );

    await userEvent.click(historyCard);

    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('показывает сообщение при отсутствии мероприятий', async () => {
    mockFetchAttendancesByUserId.mockResolvedValue([]);

    renderComponent();

    expect(
      await screen.findByText('На данный момент мероприятий нет')
    ).toBeInTheDocument();
  });

  it('открывает report modal в истории', async () => {
    renderComponent();

    const historyTab = await screen.findByRole('tab', {
      name: 'История',
    });

    await userEvent.click(historyTab);

    const reportButtons = await screen.findAllByRole('button');

    await userEvent.click(reportButtons[0]);

    expect(
      screen.getByText('Report Modal')
    ).toBeInTheDocument();
  });

  it('отображает ошибку из контекста', async () => {
    render(
      <AttendanceContext.Provider
        value={
          {
            fetchAttendancesByUserId: mockFetchAttendancesByUserId,
            fetchAttendanceStatuses: mockFetchAttendanceStatuses,
            updateAttendance: mockUpdateAttendance,
            isLoading: false,
            error: 'Ошибка загрузки',
          } as any
        }
      >
        <VolunteerEventContext.Provider value={{} as any}>
          <EventsToVisitPage />
        </VolunteerEventContext.Provider>
      </AttendanceContext.Provider>
    );

    expect(
      await screen.findByText('Ошибка загрузки')
    ).toBeInTheDocument();
  });
});