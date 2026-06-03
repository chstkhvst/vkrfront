import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReportsListPage } from './ReportsListPage';
import { ReportContext } from '../context/ReportContext';
import { NotificationProvider } from '../components/Notification';
import { BrowserRouter } from 'react-router-dom';

// mock navigate
const mockNavigate = jest.fn();

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
}));

// mock notification
const mockShowNotification = jest.fn();

jest.mock('../components/Notification', () => ({
  ...jest.requireActual('../components/Notification'),
  useNotification: () => ({
    showNotification: mockShowNotification,
  }),
  NotificationProvider: ({ children }: any) => children,
}));

// mock BanUserModal
jest.mock('../components/BanUserModal', () => ({
  BanUserModal: ({ open, userName }: any) =>
    open ? <div>Модалка бана: {userName}</div> : null,
}));

const mockFetchGroupedReports = jest.fn();
const mockMarkReportsClosed = jest.fn();

const mockReportGroups = [
  {
    reportedUserId: 'user1',
    count: 3,
    reportedUser: {
      userName: 'toxic_user',
    },
    reports: [
      {
        id: 1,
        reportReason: 'Спам',
        reportStatusId: 1,
        reportStatus: {
          name: 'На рассмотрении',
        },
        sender: {
          userName: 'ivan',
        },
      },
      {
        id: 2,
        reportReason: 'Оскорбления',
        reportStatusId: 1,
        reportStatus: {
          name: 'На рассмотрении',
        },
        sender: {
          userName: 'maria',
        },
      },
      {
        id: 3,
        reportReason: 'Флуд',
        reportStatusId: 2,
        reportStatus: {
          name: 'Закрыта',
        },
        sender: {
          userName: 'alex',
        },
      },
    ],
  },
  {
    reportedUserId: 'user2',
    count: 1,
    reportedUser: {
      userName: 'good_user',
    },
    reports: [
      {
        id: 4,
        reportReason: 'Тест',
        reportStatusId: 2,
        reportStatus: {
          name: 'Закрыта',
        },
        sender: {
          userName: 'test',
        },
      },
    ],
  },
];

const renderComponent = (contextOverrides = {}) => {
  return render(
    <BrowserRouter>
      <NotificationProvider>
        <ReportContext.Provider
          value={{
            reportGroups: mockReportGroups,
            isLoading: false,
            error: null,
            fetchGroupedReports: mockFetchGroupedReports,
            markReportsClosed: mockMarkReportsClosed,
            ...contextOverrides,
          } as any}
        >
          <ReportsListPage />
        </ReportContext.Provider>
      </NotificationProvider>
    </BrowserRouter>
  );
};

describe('ReportsListPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('загружает жалобы при монтировании', async () => {
    renderComponent();

    await waitFor(() => {
      expect(mockFetchGroupedReports).toHaveBeenCalled();
    });
  });

  it('отображает группы жалоб', () => {
    renderComponent();

    expect(screen.getByText('toxic_user')).toBeInTheDocument();
    expect(screen.getByText('good_user')).toBeInTheDocument();

    expect(screen.getByText('Всего жалоб: 3')).toBeInTheDocument();
    expect(screen.getByText('Всего жалоб: 1')).toBeInTheDocument();
  });

  it('работает поиск по пользователю', async () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText('Поиск');

    await userEvent.type(searchInput, 'toxic');

    expect(screen.getByText('toxic_user')).toBeInTheDocument();
    expect(screen.queryByText('good_user')).not.toBeInTheDocument();
  });

  it('показывает сообщение если ничего не найдено', async () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText('Поиск');

    await userEvent.type(searchInput, 'unknown_user');

    expect(screen.getByText('Ничего не найдено')).toBeInTheDocument();
  });

  it('раскрывает дополнительные жалобы', async () => {
    renderComponent();

    expect(screen.queryByText('Флуд')).not.toBeInTheDocument();

    const expandButton = screen.getByRole('button', {
      name: /Показать еще 1/i,
    });

    await userEvent.click(expandButton);

    expect(screen.getByText('Флуд')).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: /Свернуть/i })
    ).toBeInTheDocument();
  });

  it('открывает модалку блокировки', async () => {
    renderComponent();

    const banButtons = screen.getAllByRole('button', {
      name: /Заблокировать/i,
    });

    await userEvent.click(banButtons[0]);

    expect(
      screen.getByText('Модалка бана: toxic_user')
    ).toBeInTheDocument();
  });

  it('отмечает жалобы как закрытые', async () => {
    mockMarkReportsClosed.mockResolvedValue(true);

    renderComponent();

    const closeButtons = screen.getAllByRole('button', {
      name: /Отклонить жалобы/i,
    });

    await userEvent.click(closeButtons[0]);

    await waitFor(() => {
      expect(mockMarkReportsClosed).toHaveBeenCalledWith('user1');
      expect(mockShowNotification).toHaveBeenCalledWith(
        'Жалобы отмечены',
        'info'
      );
    });
  });

  it('переходит в профиль пользователя', async () => {
    renderComponent();

    const profileButtons = screen.getAllByRole('button', {
      name: /Перейти в профиль пользователя/i,
    });

    await userEvent.click(profileButtons[0]);

    expect(mockNavigate).toHaveBeenCalledWith('/user-for-moder/user1');
  });

  it('не показывает кнопки действий если нет жалоб на рассмотрении', () => {
    renderComponent();

    const goodUserCard = screen
      .getByText('good_user')
      .closest('.MuiCard-root');

    expect(goodUserCard).toBeInTheDocument();

    expect(
      screen.getAllByRole('button', { name: /Заблокировать/i })
    ).toHaveLength(1);

    expect(
      screen.getAllByRole('button', { name: /Отклонить жалобы/i })
    ).toHaveLength(1);
  });

  it('отображает ошибку', () => {
    renderComponent({
      error: 'Ошибка загрузки',
    });

    expect(screen.getByText('Ошибка загрузки')).toBeInTheDocument();
  });

  it('отображает circular', () => {
    renderComponent({
      isLoading: true,
    });

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });
});