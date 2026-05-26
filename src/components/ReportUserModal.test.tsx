import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReportUserModal } from './ReportUserModal';
import { ReportContext } from '../context/ReportContext';
import { NotificationProvider } from './Notification';

// мокаем контекст
const mockCreateReport = jest.fn();

const renderModal = (props = {}) => {
  const defaultProps = {
    open: true,
    onClose: jest.fn(),
    reportedUserId: 'user-123',
    reportedUserName: 'Test User',
    contextInfo: { name: 'Event', id: 1 },
    onReportSuccess: jest.fn(),
  };

  return render(
    <NotificationProvider>
      <ReportContext.Provider value={{ createReport: mockCreateReport } as any}>
        <ReportUserModal {...defaultProps} {...props} />
      </ReportContext.Provider>
    </NotificationProvider>
  );
};

describe('ReportUserModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCreateReport.mockResolvedValue({ id: 1 });
  });

  it('нельзя пожаловаться без указания причины', () => {
    renderModal();
    
    const submitButton = screen.getByRole('button', { name: /Отправить жалобу/i });
    expect(submitButton).toBeDisabled();
  });

  it('успешная отправка жалобы с корректной причиной', async () => {
    const onReportSuccessMock = jest.fn();
    const onCloseMock = jest.fn();
    
    renderModal({
      onReportSuccess: onReportSuccessMock,
      onClose: onCloseMock,
    });
    
    const reasonInput = screen.getByLabelText(/Причина жалобы/i);
    await userEvent.type(reasonInput, 'Отправляет спам в личные сообщения');
    
    const submitButton = screen.getByRole('button', { name: /Отправить жалобу/i });
    expect(submitButton).not.toBeDisabled();
    
    await userEvent.click(submitButton);
    
    await waitFor(() => {
      expect(mockCreateReport).toHaveBeenCalledTimes(1);
      expect(mockCreateReport).toHaveBeenCalledWith(
        expect.objectContaining({
          reportedUserId: 'user-123',
          reportReason: 'Отправляет спам в личные сообщения',
        })
      );
      expect(onReportSuccessMock).toHaveBeenCalled();
      expect(onCloseMock).toHaveBeenCalled();
    });
  });

  it('трим пробелов', async () => {
    renderModal();
    
    await userEvent.type(
      screen.getByLabelText(/Причина жалобы/i),
      '   Нарушение правил   '
    );
    
    await userEvent.click(screen.getByRole('button', { name: /Отправить жалобу/i }));
    
    await waitFor(() => {
      expect(mockCreateReport).toHaveBeenCalledWith(
        expect.objectContaining({
          reportReason: 'Нарушение правил'
        })
      );
    });
  });

  it('обработка ошибок при отправке', async () => {
    mockCreateReport.mockRejectedValue(new Error('Network error'));
    
    renderModal();
    
    await userEvent.type(screen.getByLabelText(/Причина жалобы/i), 'Valid reason');
    await userEvent.click(screen.getByRole('button', { name: /Отправить жалобу/i }));
    
    await waitFor(() => {
      const errorMessages = screen.getAllByText('Network error');
      expect(errorMessages.length).toBeGreaterThan(0);
      expect(screen.getByText('Жалоба на пользователя')).toBeInTheDocument();
    });
  });

  it('закрытие формы при отмене', async () => {
    const onCloseMock = jest.fn();
    renderModal({ onClose: onCloseMock });
    
    await userEvent.click(screen.getByRole('button', { name: 'Отмена' }));
    
    expect(onCloseMock).toHaveBeenCalled();
    expect(mockCreateReport).not.toHaveBeenCalled();
  });

  it('во время отправки загрузка и кнопки заблокированы', async () => {
    mockCreateReport.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));
    
    renderModal();
    
    await userEvent.type(screen.getByLabelText(/Причина жалобы/i), 'Valid reason');
    await userEvent.click(screen.getByRole('button', { name: /Отправить жалобу/i }));

    expect(screen.getByText('Отправка...')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    
    expect(screen.getByLabelText(/Причина жалобы/i)).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Отмена' })).toBeDisabled();
  });

});