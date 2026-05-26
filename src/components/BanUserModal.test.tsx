import {
    render,
    screen,
    waitFor
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { BanUserModal } from './BanUserModal';
import { BanContext } from '../context/BanContext';
import { NotificationProvider } from './Notification';

const mockCreateBan = jest.fn();

const defaultProps = {
    open: true,
    onClose: jest.fn(),
    userId: '123',
    userName: 'Иван',
    onBanSuccess: jest.fn().mockResolvedValue(undefined)
};

const renderModal = (props = {}) => {
    return render(
        <NotificationProvider>
            <BanContext.Provider
                value={{
                    createBan: mockCreateBan
                } as any}
            >
                <BanUserModal
                    {...defaultProps}
                    {...props}
                />
            </BanContext.Provider>
        </NotificationProvider>
    );
};

describe('BanUserModal', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('кнопка "Заблокировать" недосутпна, если не введена причина бана', async () => {
        renderModal();

        const submitButton = screen.getByRole('button', {
            name: /Да, заблокировать/i
        });

        expect(submitButton).toBeDisabled();

        expect(mockCreateBan).not.toHaveBeenCalled();
    });

    it('при корректно введенной причине бана вызывается создание с trim', async () => {
        mockCreateBan.mockResolvedValue({
            id: 1
        });

        renderModal();

        await userEvent.type(
            screen.getByLabelText(/Причина блокировки/i),
            '   Спам   '
        );

        await userEvent.click(
            screen.getByRole('button', {
                name: /Да, заблокировать/i
            })
        );

        await waitFor(() => {
            expect(mockCreateBan).toHaveBeenCalledWith({
                bannedUserId: '123',
                banReason: 'Спам'
            });
        });
    });

    it('вызывает onBanSuccess при успешном бане', async () => {
        mockCreateBan.mockResolvedValue({
            id: 1
        });

        const onBanSuccess = jest.fn().mockResolvedValue(undefined);

        renderModal({
            onBanSuccess
        });

        await userEvent.type(
            screen.getByLabelText(/Причина блокировки/i),
            'Спам'
        );

        await userEvent.click(
            screen.getByRole('button', {
                name: /Да, заблокировать/i
            })
        );

        await waitFor(() => {
            expect(onBanSuccess).toHaveBeenCalledTimes(1);
        });
    });

    it('при отправке бана блокирует кнопки', async () => {
        mockCreateBan.mockImplementation(
            () =>
                new Promise(resolve =>
                    setTimeout(
                        () => resolve({ id: 1 }),
                        100
                    )
                )
        );

        renderModal();

        const input = screen.getByLabelText(
            /Причина блокировки/i
        );

        await userEvent.type(input, 'Спам');

        await userEvent.click(
            screen.getByRole('button', {
                name: /Да, заблокировать/i
            })
        );

        expect(input).toBeDisabled();

        expect(
            screen.getByRole('button', {
                name: /Блокировка/i
            })
        ).toBeDisabled();

        expect(
            screen.getByRole('button', {
                name: /Отмена/i
            })
        ).toBeDisabled();
    });

    it('вызывает onClose при отмене', async () => {
        const onClose = jest.fn();

        renderModal({
            onClose
        });

        await userEvent.click(
            screen.getByRole('button', {
                name: /Отмена/i
            })
        );

        expect(onClose).toHaveBeenCalledTimes(1);
    });
});