import {
    render,
    screen,
    fireEvent,
    waitFor
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { EventForm } from './EventForm';
import { NotificationProvider } from './Notification';

jest.mock('./MapPicker', () => ({
    MapPicker: ({ onLocationSelect }: any) => (
        <button
            data-testid="mock-map"
            onClick={() => onLocationSelect(55.75, 37.61)}
        >
            Mock Map
        </button>
    )
}));

describe('EventForm', () => {
    const mockCategory = {
        id: 1,
        categoryName: 'Экология и благоустройство'
    };

    const mockCity = {
        id: 1,
        name: 'Москва',
        subject: 'Московская область'
    };

    const defaultProps = {
        mode: 'organizer' as const,
        eventCategories: [mockCategory],
        cities: [mockCity],

        geocode: jest.fn(),
        reverseGeocode: jest.fn(),

        onSubmit: jest.fn(),

        submitting: false,

        submitButtonText: 'Создать',
        submittingButtonText: 'Создание...',

        title: 'Создание события',

        onCancel: jest.fn()
    };

    const renderForm = (props = {}) => {
        return render(
            <NotificationProvider>
                <EventForm
                    {...defaultProps}
                    {...props}
                />
            </NotificationProvider>
        );
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('для организаторов отображение дополнительных полей', () => {
        renderForm();

        expect(
            screen.getByRole('spinbutton', {
                name: /Баллы/i
            })
        ).toBeInTheDocument();
    });

    it('в режиме редактирования нельзя менять изображения', () => {
        renderForm({
            mode: 'edit'
        });

        expect(
            screen.queryByText('Загрузить изображение')
        ).not.toBeInTheDocument();
    });

    it('некоторые поля в режиме редактирования отображаются, но их нельзя изменить', () => {
        renderForm({
            disabledFields: ['name', 'participantsLimit']
        });

        expect(
            screen.getByRole('textbox', {
                name: /Название/i
            })
        ).toBeDisabled();

        expect(
            screen.getByRole('spinbutton', {
                name: /Лимит участников/i
            })
        ).toBeDisabled();
    });

    it('незаполненная форма не отправляется', async () => {
        renderForm();

        await userEvent.click(
            screen.getByRole('button', {
                name: 'Создать'
            })
        );

        expect(defaultProps.onSubmit).not.toHaveBeenCalled();
    });

    it('при нажатии на карту выбирается адрес', async () => {
        const reverseGeocodeMock = jest.fn().mockResolvedValue({
            lat: '55.75',
            lon: '37.61',
            display_name: 'Москва, Красная площадь'
        });

        renderForm({
            reverseGeocode: reverseGeocodeMock
        });

        await userEvent.click(
            screen.getByTestId('mock-map')
        );

        await waitFor(() => {
            expect(reverseGeocodeMock).toHaveBeenCalledWith(
                55.75,
                37.61
            );
        });
    });

    it('нельзя выбрать геопозицию за пределами РФ', async () => {
        const reverseGeocodeMock = jest.fn().mockRejectedValue({
            status: 400,
            response: 'Location must be within Russia'
        });

        renderForm({
            reverseGeocode: reverseGeocodeMock
        });

        await userEvent.click(
            screen.getByTestId('mock-map')
        );

        await waitFor(() => {
            expect(
                screen.getByText(
                    'Можно выбирать только локации в пределах РФ'
                )
            ).toBeInTheDocument();
        });
    });

    it('в режиме создания отображается кнопка "Создать"', () => {
        renderForm();

        expect(
            screen.getByRole('button', {
                name: 'Создать'
            })
        ).toBeInTheDocument();
    });

    it('показывается кнопка отмены создания', () => {
        renderForm();

        expect(
            screen.getByRole('button', {
                name: 'Отмена'
            })
        ).toBeInTheDocument();
    });

    it('проверка типа и размера изображения', async () => {
        renderForm();
        
        const fileInput = screen.getByLabelText(/Загрузить изображение/i);
        const largeFile = new File(['a'.repeat(6 * 1024 * 1024)], 'large.jpg', { type: 'image/jpeg' });
        
        fireEvent.change(fileInput, { target: { files: [largeFile] } });
        expect(screen.getByText('Загрузить изображение')).toBeInTheDocument();
        const wrongTypeFile = new File(['content'], 'document.pdf', { type: 'application/pdf' });
        fireEvent.change(fileInput, { target: { files: [wrongTypeFile] } });
        expect(screen.getByText('Загрузить изображение')).toBeInTheDocument();
        const validFile = new File(['content'], 'image.jpg', { type: 'image/jpeg' });
        fireEvent.change(fileInput, { target: { files: [validFile] } });
        expect(await screen.findByText(/Файл: image.jpg/)).toBeInTheDocument();
    });

    it('для волонтера нельзя установить баллы', () => {
        renderForm({ mode: 'volunteer' });
        
        expect(screen.queryByLabelText(/Баллы/i)).not.toBeInTheDocument();
    });

    it('нельзя ввести прошедшую дату', async () => {
        renderForm();

        fireEvent.change(
            screen.getByLabelText(/Дата и время/i),
            {
                target: {
                    value: '2000-01-01T10:00'
                }
            }
        );

        await waitFor(() => {
            expect(
                screen.getByText(
                    'Дата мероприятия не может быть раньше сегодняшнего дня'
                )
            ).toBeInTheDocument();
        });
    });

    it('проверка корректности ввода количества участников', async () => {
        renderForm();

        await userEvent.clear(
            screen.getByLabelText(/Лимит участников/i)
        );

        await userEvent.type(
            screen.getByLabelText(/Лимит участников/i),
            '500'
        );

        await waitFor(() => {
            expect(
                screen.getByText(
                    'Лимит участников не может превышать 200'
                )
            ).toBeInTheDocument();
        });
    });
});