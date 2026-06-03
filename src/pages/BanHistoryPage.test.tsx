import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { BanHistoryPage } from './BanHistoryPage';
import { BanContext } from '../context/BanContext';
import { NotificationProvider } from '../components/Notification';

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

const mockFetchBans = jest.fn();
const mockUpdateBan = jest.fn();

const mockBans = [
  {
    id: 1,
    bannedUserId: 'user1',
    isActive: true,
    banReason: 'Спам и оскорбления',
    createdAt: '2026-05-20T10:00:00',
    moder: {
      userName: 'moderator1',
      profileImagePath: '',
    },
    bannedUser: {
      userName: 'toxic_user',
      profileImagePath: '',
    },
  },
  {
    id: 2,
    bannedUserId: 'user2',
    isActive: false,
    banReason: 'Флуд',
    createdAt: '2026-05-10T10:00:00',
    moder: {
      userName: 'admin',
      profileImagePath: '',
    },
    bannedUser: {
      userName: 'good_user',
      profileImagePath: '',
    },
  },
];

const renderComponent = (contextOverrides = {}) => {
  return render(
    <BrowserRouter>
      <NotificationProvider>
        <BanContext.Provider
          value={{
            bans: mockBans,
            isLoading: false,
            error: null,
            fetchBans: mockFetchBans,
            updateBan: mockUpdateBan,
            ...contextOverrides,
          } as any}
        >
          <BanHistoryPage />
        </BanContext.Provider>
      </NotificationProvider>
    </BrowserRouter>
  );
};

describe('BanHistoryPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('загружает список банов при монтировании', async () => {
    renderComponent();

    await waitFor(() => {
      expect(mockFetchBans).toHaveBeenCalled();
    });
  });

  it('отображает список банов', () => {
    renderComponent();

    expect(screen.getByText('moderator1')).toBeInTheDocument();
    expect(screen.getByText('toxic_user')).toBeInTheDocument();

    expect(screen.getByText('admin')).toBeInTheDocument();
    expect(screen.getByText('good_user')).toBeInTheDocument();

    expect(screen.getByText('Спам и оскорбления')).toBeInTheDocument();
    expect(screen.getByText('Флуд')).toBeInTheDocument();
  });

  it('работает поиск', async () => {
    renderComponent();

    const input = screen.getByPlaceholderText(
      'Поиск (модератор, пользователь, причина)'
    );

    await userEvent.type(input, 'toxic');

    await waitFor(() => {
      expect(mockFetchBans).toHaveBeenLastCalledWith('toxic');
    });
  });

  it('переходит в профиль пользователя', async () => {
    renderComponent();

    const profileButtons = screen.getAllByRole('button', {
      name: /Профиль/i,
    });

    await userEvent.click(profileButtons[0]);

    expect(mockNavigate).toHaveBeenCalledWith('/user-for-moder/user1');
  });

  it('разбанивает пользователя', async () => {
    mockUpdateBan.mockResolvedValue(true);

    renderComponent();

    const unbanButton = screen.getByRole('button', {
      name: /Разбанить/i,
    });

    await userEvent.click(unbanButton);

    await waitFor(() => {
      expect(mockUpdateBan).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          id: 1,
          isActive: false,
        })
      );

      expect(mockShowNotification).toHaveBeenCalledWith(
        'Пользователь разбанен',
        'success'
      );
    });
  });

  it('показывает ошибку если разбан не удался', async () => {
    mockUpdateBan.mockResolvedValue(false);

    renderComponent();

    const unbanButton = screen.getByRole('button', {
      name: /Разбанить/i,
    });

    await userEvent.click(unbanButton);

    await waitFor(() => {
      expect(mockShowNotification).toHaveBeenCalledWith(
        'Ошибка разбана',
        'error'
      );
    });
  });

  it('не показывает кнопку разбана для неактивного бана', () => {
    renderComponent();

    const unbanButtons = screen.getAllByRole('button', {
      name: /Разбанить/i,
    });

    expect(unbanButtons).toHaveLength(1);
  });

  it('отображает circular', () => {
    renderComponent({
      isLoading: true,
      bans: [],
    });

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('отображает ошибку', () => {
    renderComponent({
      error: 'Ошибка загрузки',
    });

    expect(screen.getByText('Ошибка загрузки')).toBeInTheDocument();
  });

  it('отображает сообщение если банов нет', () => {
    renderComponent({
      bans: [],
    });

    expect(screen.getByText('Ничего не найдено')).toBeInTheDocument();
  });
});