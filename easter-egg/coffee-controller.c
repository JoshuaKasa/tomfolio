#include <stdio.h>

int main(void)
{
    int running = 1;
    int choice;
    int code;
    int value;
    int attempts;
    int authenticated;
    int diagnostics_ok;
    int temperature;
    int pressure;
    int checksum;

    printf("CM-210 Controller\n");
    printf("Firmware 2.4.1\n");

    while (running)
    {
        printf("\nMain menu\n");
        printf("1 - Beverage selection\n");
        printf("2 - Status\n");
        printf("0 - Shutdown\n");
        printf("> ");

        if (scanf("%d", &choice) != 1)
        {
            return 1;
        }

        if (choice == 1)
        {
            printf("\nSelect beverage\n");
            printf("1 - Espresso\n");
            printf("2 - Americano\n");
            printf("3 - Cappuccino\n");
            printf("0 - Back\n");
            printf("> ");

            if (scanf("%d", &choice) != 1)
            {
                return 1;
            }

            if (choice == 1)
            {
                printf("Espresso selected.\n");
            }
            else if (choice == 2)
            {
                printf("Americano selected.\n");
            }
            else if (choice == 3)
            {
                printf("Cappuccino selected.\n");
            }
            else if (choice != 0)
            {
                printf("Invalid selection.\n");
            }
        }
        else if (choice == 2)
        {
            printf("\nStatus\n");
            printf("Water: OK\nBeans: OK\nHeater: OK\nPump: OK\n");
        }
        else if (choice == 73)
        {
            attempts = 0;
            authenticated = 0;
            diagnostics_ok = 0;

            printf("\nMaintenance mode\n");

            while (attempts < 3 && !authenticated)
            {
                printf("Code: ");

                if (scanf("%d", &code) != 1)
                {
                    return 1;
                }

                value = (code ^ 0x2A6D) + 0x37;
                value &= 0xFFFF;

                if ((value & 0xFF00) == 0x2F00 && (value & 0x00FF) == 0x61)
                {
                    authenticated = 1;
                }
                else
                {
                    attempts++;
                    printf("Invalid code.\n");
                }
            }

            while (authenticated)
            {
                printf("\nMaintenance\n");
                printf("1 - Diagnostics\n");
                printf("2 - Device information\n");
                printf("3 - Calibration\n");
                printf("0 - Back\n");
                printf("> ");

                if (scanf("%d", &choice) != 1)
                {
                    return 1;
                }

                if (choice == 1)
                {
                    temperature = 80 + (code % 20);
                    pressure = 30 + ((code / 10) % 20);
                    checksum = (code * 5 + 3) % 101;
                    diagnostics_ok = 0;

                    printf("\nDiagnostics\n");

                    if (temperature == 91)
                    {
                        printf("Temperature: OK\n");

                        if (pressure == 47)
                        {
                            printf("Pressure: OK\n");

                            if (checksum == 23)
                            {
                                printf("Controller: OK\n");
                                diagnostics_ok = 1;
                            }
                            else
                            {
                                printf("Controller: error\n");
                            }
                        }
                        else
                        {
                            printf("Pressure: error\n");
                        }
                    }
                    else
                    {
                        printf("Temperature: error\n");
                    }
                }
                else if (choice == 2)
                {
                    printf("\nModel: CM-210\nFirmware: 2.4.1\nHardware: Rev C\n");
                }
                else if (choice == 3)
                {
                    if (diagnostics_ok)
                    {
                        printf("\nCalibration\nTemperature offset: 3\n");
                        printf("Pressure offset: -1\nFlow coefficient: 87\n");
                    }
                    else
                    {
                        printf("Diagnostics required.\n");
                    }
                }
                else if (choice == 0)
                {
                    authenticated = 0;
                }
                else
                {
                    printf("Invalid selection.\n");
                }
            }
        }
        else if (choice == 0)
        {
            running = 0;
        }
        else
        {
            printf("Invalid selection.\n");
        }
    }

    printf("Controller offline.\n");
    return 0;
}
