// components/PermisConst/PermisHeader.jsx
import CheckIcon from '@mui/icons-material/Check';
import PersonIcon from '@mui/icons-material/Person';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import EngineeringIcon from '@mui/icons-material/Engineering';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import { Key, ReactElement, JSXElementConstructor, ReactNode, ReactPortal } from 'react';

const iconMap = {
    person: <PersonIcon fontSize="small" />,
    architecture: <AccountBalanceIcon fontSize="small" />,
    engineering: <EngineeringIcon fontSize="small" />,
    attach_file: <AttachFileIcon fontSize="small" />,
    check: <CheckIcon fontSize="small" />,
};

const PermisHeader = ({ steps, currentStep, getStepProgress, onReset, onStepChange, completedSections = {}, sidebarItems = {} }) => (
    <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
            <div className="text-center mb-6">
                                <button
                    type="button"
                    className="bg-gray-300 absolute top-5 left-5 p-2 rounded-md hover:bg-gray-400 transition"
                    onClick={() => (window.location.href = "/dashboard-client")}
                >
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="lucide lucide-arrow-left text-gray-800 w-5 h-5"
                        aria-hidden="true"
                    >
                        <path d="m12 19-7-7 7-7"></path>
                        <path d="M19 12H5"></path>
                    </svg>
                </button>
                <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1">
                    SOUMETTRE UN DOSSIER DE PERMIS DE CONSTRUIRE
                </h1>
                <p className="text-gray-600 text-sm sm:text-base">Complétez votre demande étape par étape</p>
            </div>

            <div className="mb-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center text-sm text-gray-600 mb-3">
                    <span className="mb-2 sm:mb-0">Progression</span>
                    <div className="flex items-center space-x-4">
                        <span>{getStepProgress()}%</span>
                        <button onClick={onReset} className="text-red-500 hover:text-red-700 text-xs underline">
                            Réinitialiser
                        </button>
                    </div>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-[#269745] h-2 rounded-full transition-all duration-300"
                        style={{ width: `${getStepProgress()}%` }} />
                </div>
            </div>
            <div className="flex justify-between">
                {steps.map((step: { id: Key | null | undefined; title: string | number | bigint | boolean | ReactElement<unknown, string | JSXElementConstructor<any>> | Iterable<ReactNode> | Promise<string | number | bigint | boolean | ReactPortal | ReactElement<unknown, string | JSXElementConstructor<any>> | Iterable<ReactNode> | null | undefined> | null | undefined; icon: string | number; required: any; }) => {
                    const previousStepsCompleted = steps
                        .filter((previousStep: { id: number; }) => previousStep.id < step.id)
                        .every((previousStep: { id: string | number; }) =>
                            (sidebarItems[previousStep.id] || []).every((section) =>
                                section.isDynamic ||
                                section.files ||
                                completedSections[`${previousStep.id}-${section.id}`]
                            )
                        );

                    const isStepDisabled = step.id > currentStep && !previousStepsCompleted;

                    return (
                        <button
                            key={step.id}
                            type="button"
                            disabled={isStepDisabled}
                            onClick={() => onStepChange && onStepChange(step.id)}
                            title={isStepDisabled ? 'Complétez les étapes précédentes obligatoires' : step.title}
                            className={`flex flex-col items-center focus:outline-none ${isStepDisabled ? 'cursor-not-allowed opacity-50' : ''}`}
                        >
                            <div className="flex items-center flex-col">
                                <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold transition-all ${isStepDisabled
                                    ? 'bg-gray-100 text-gray-400'
                                    : currentStep === step.id
                                        ? 'bg-[#269745] text-white shadow-lg'
                                        : currentStep > step.id
                                            ? 'bg-green-100 text-[#269745] hover:bg-green-200 cursor-pointer'
                                            : 'bg-gray-200 text-gray-500 hover:bg-gray-300 cursor-pointer'
                                }`}>
                                    {currentStep > step.id
                                        ? iconMap.check
                                        : iconMap[step.icon] || <PersonIcon fontSize="small" />}
                                </div>
                                <span className={`mt-2 text-xs sm:text-sm font-medium text-center ${currentStep === step.id ? 'text-[#269745]' : 'text-gray-600'}`}>
                                    {step.title}{step.required && <span className="text-red-500 ml-1" title="Étape obligatoire">*</span>}
                                </span>
                                {step.required && (
                                    <span className="mt-1 text-[10px] text-red-500">Obligatoire</span>
                                )}
                            </div>
                        </button>
                    );
                })}
            </div>
        </div>
    </div>
);

export default PermisHeader;
